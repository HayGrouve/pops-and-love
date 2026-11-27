import { chromium } from '@playwright/test';
const b = await chromium.launch();
for (const [w, h] of [[1280, 800], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript(() => {
    window.__cls = 0; window.__shifts = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push([Math.round(e.startTime), +e.value.toFixed(3), e.sources?.map((s) => s.node?.className || s.node?.nodeName).join('|')]); } }).observe({ type: 'layout-shift', buffered: true });
  });
  await p.goto('http://localhost:3313/en#box', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ cls: +window.__cls.toFixed(3), shifts: window.__shifts.slice(0, 6), inH: Math.round(document.querySelector('.box__in').getBoundingClientRect().height) }));
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
