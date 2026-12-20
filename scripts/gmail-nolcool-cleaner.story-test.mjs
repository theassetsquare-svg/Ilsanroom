#!/usr/bin/env node
/**
 * gmail-nolcool-cleaner.mjs 시험 — 「사연」 메일은 어떤 경우에도 휴지통에 가지 않는다(대표님 2026-12-20 「사연 = 남김」).
 * 실행: node scripts/gmail-nolcool-cleaner.story-test.mjs  (통과 = 0, 실패 = 1)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const S = 'onboarding@resend.dev';
const old = '2026-11-01T00:00:00Z';
const threads = [
  // 사연 메일 — 같은 제목 여러 통이어도, 오래돼도, 경보 유형 낱말이 섞여도 전부 보존
  { id: 's1', subject: '[놀쿨] 손님 사연 — 나이트 사연 · 12-20 09:00', sender: S, date: '2026-12-20T00:00:00Z' },
  { id: 's2', subject: '[놀쿨] 손님 사연 — 나이트 사연 · 12-19 09:00', sender: S, date: '2026-12-19T00:00:00Z' },
  { id: 's3', subject: '✅ [놀쿨] 손님 사연 — 24h 회귀 북극성', sender: S, date: old },
  // 대조군 — 경보 중복분은 여전히 휴지통
  { id: 'a1', subject: '[놀쿨] 24h 회귀 요약', sender: S, date: '2026-12-20T00:00:00Z' },
  { id: 'a2', subject: '[놀쿨] 24h 회귀 요약', sender: S, date: '2026-12-19T00:00:00Z' },
];
const dir = mkdtempSync(join(tmpdir(), 'cleaner-'));
const f = join(dir, 'threads.json');
writeFileSync(f, JSON.stringify(threads));
const out = JSON.parse(execFileSync('node', [new URL('./gmail-nolcool-cleaner.mjs', import.meta.url).pathname, f], { encoding: 'utf8' }));
const trashed = new Set(out.trash.map((t) => t.id));
const fails = [];
for (const id of ['s1', 's2', 's3']) if (trashed.has(id)) fails.push(`사연 ${id} 가 휴지통으로 감`);
if (!trashed.has('a2')) fails.push('대조군 a2(경보 중복분)가 휴지통으로 가지 않음 — 판정기가 바뀜');
if (trashed.has('a1')) fails.push('대조군 a1(경보 최신 1통)이 휴지통으로 감');
if (fails.length) {
  console.error('[gmail-cleaner story-test] FAIL\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log(`[gmail-cleaner story-test] PASS — 사연 3통 보존 · 경보 중복 1통만 휴지통`);
