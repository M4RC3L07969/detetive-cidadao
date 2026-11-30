import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(400_000);
test('perfil de CPU andando pela cidade', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Perf');
  await page.waitForTimeout(3000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  // frame times + longas tarefas
  await page.evaluate(() => { (window as any).__ft = []; let a = performance.now(); const f = () => { const b = performance.now(); (window as any).__ft.push(b - a); a = b; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.keyboard.down('w'); await page.keyboard.down('Shift');
  await page.waitForTimeout(12000);
  await page.keyboard.up('Shift'); await page.keyboard.up('w');
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map<string, number>(); const dtMap = new Map<number, number>();
  profile.samples!.forEach((id, i) => dtMap.set(id, (dtMap.get(id) ?? 0) + (profile.timeDeltas![i] ?? 0)));
  for (const n of profile.nodes) { const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dtMap.get(n.id) ?? 0)); }
  const tot = [...self.values()].reduce((a, b) => a + b, 0);
  console.log([...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${(v / tot * 100).toFixed(1)}%  ${k}`).join('\n'));
  const ft: number[] = await page.evaluate(() => (window as any).__ft);
  ft.sort((a, b) => a - b);
  console.log('desenhos por quadro', await page.evaluate(() => { const d = (window as any).__detetive; return (d as any).renderInfo?.() ?? 'n/a'; }));
  console.log('frames', ft.length, 'mediana', ft[Math.floor(ft.length / 2)]!.toFixed(1), 'p95', ft[Math.floor(ft.length * 0.95)]!.toFixed(1), 'max', ft[ft.length - 1]!.toFixed(1));
});
