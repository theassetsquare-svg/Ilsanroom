#!/usr/bin/env node
/**
 * [대표님 2026-12-20 06:02 「다시는 일어나지 않게 … 자동화로해서 최적화로 설정」 · 듀엣 일감 줄 18-①]
 * 깃허브 액션 결과물(actions/upload-artifact)이 저장 공간(무료 500MB, 패키지와 같이 씀)을 채우면 메일이 온다.
 * 그래서 모든 업로드는 retention-days 를 1~3 으로 꼭 적는다. 없거나 3 보다 크면 빌드 실패.
 * 공식: https://github.com/actions/upload-artifact (retention-days 최소 1 · 적지 않으면 저장소 설정 = 기본 90일)
 *       https://docs.github.com/en/billing/concepts/product-billing/github-actions (결과물 + 패키지 저장 공간 합산)
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const MAX = 3;
const dir = '.github/workflows';
if (!existsSync(dir)) { console.log('✅ artifact-retention-gate: 워크플로 없음'); process.exit(0); }
const bad = [];
let count = 0;
for (const f of readdirSync(dir).filter((n) => /\.ya?ml$/.test(n))) {
  const lines = readFileSync(join(dir, f), 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (!/uses:\s*actions\/upload-artifact@/.test(line)) return;
    count++;
    const ind = line.length - line.trimStart().length;
    // 같은 단계(step) 안의 줄만 본다: 다음 「- 」 단계나 더 바깥 들여쓰기에서 멈춘다
    let days = null;
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j];
      if (!l.trim()) continue;
      const li = l.length - l.trimStart().length;
      if (li < ind || (li === ind - 2 && l.trimStart().startsWith('- ')) || (li <= ind && l.trimStart().startsWith('- '))) break;
      const m = /^\s*retention-days:\s*['"]?(\d+)/.exec(l);
      if (m) { days = Number(m[1]); break; }
    }
    if (days === null) bad.push(`${f}:${i + 1} retention-days 없음(기본 90일)`);
    else if (days < 1 || days > MAX) bad.push(`${f}:${i + 1} retention-days ${days} (1~${MAX} 이어야 함)`);
  });
}
if (bad.length) {
  console.error(`🛑 artifact-retention-gate: ${bad.length}곳\n  ` + bad.join('\n  '));
  process.exit(1);
}
console.log(`✅ artifact-retention-gate: 업로드 ${count}곳 모두 보관 ${MAX}일 이하`);
