import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Os testes NUNCA tocam no banco de verdade (servidor/dados/detetive.db): sobem um servidor do jogo
// próprio na porta 8798 com um banco descartável em testes/saida/, apagado a cada rodada,
// e um preview na 4174 que manda a API pra ele. Assim jogador "Teste", "Ana", "Bia"... não vão pro ranking.
const PORTA_TESTE = 8798;
const BANCO_TESTE = 'testes/saida/teste.db';

// usa o Chrome instalado na máquina (ou o Chromium do Playwright, se não tiver Chrome); roda contra o build (npm run build antes)
const TEM_CHROME = ['/opt/google/chrome/chrome', '/usr/bin/google-chrome'].some((c) => existsSync(c));
export default defineConfig({
  testDir: 'testes',
  timeout: 90_000,
  workers: 1, // render por software (swiftshader): um teste de cada vez
  use: {
    baseURL: 'http://localhost:4174',
    channel: TEM_CHROME ? 'chrome' : undefined,
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: [
    {
      command: `rm -f ${BANCO_TESTE} ${BANCO_TESTE}-wal ${BANCO_TESTE}-shm && node --no-warnings servidor/index.mjs`,
      port: PORTA_TESTE,
      env: { PORTA: String(PORTA_TESTE), BANCO: BANCO_TESTE },
      reuseExistingServer: false,
    },
    {
      command: 'npx vite preview --port 4174 --strictPort',
      port: 4174,
      env: { PORTA_API: String(PORTA_TESTE) },
      reuseExistingServer: false,
    },
  ],
});
