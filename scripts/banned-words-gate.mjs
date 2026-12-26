/**
 * [대표님 2026-12-20 17:26 「앞으로 모든플랫폼 … 광고라는 단어는 절대로 넣지마」 · 17:32 「광고문의는 광고주 구하는거 잖아 내비둬」
 *  · 2026-12-27 01:01 「광고 단어와 부모님 단어는 넣지 않는다」]
 * 손님 화면에 나갈 수 있는 글에 두 낱말이 있으면 빌드 실패.
 * 보는 곳: src · functions 의 글자값과 JSX 글(주석 · 정규식 제외), src/data 의 json 값, index.html · public · dist 의 글 파일.
 * 남기는 것: 「광고문의」, 그리고 법이 표시를 요구하는 「광고성 정보」 · 「(광고)」
 *   (정보통신망법 제50조 · 같은 법 시행령 제61조 3항 별표 6 — 수신 동의와 제목 표시).
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import ts from 'typescript';

const BAD = /광고|부모님/;
const KEEP = /광고문의|광고성 (?:정보|수신)|\(광고\)/g;
// 화면에 나가지 않는 json 칸(근거 · 설명 메모)
const JSON_NOTE_KEYS = new Set(['설명', '근거', 'note', '_note', '_comment']);

const walk = (d, out = []) => {
  if (!existsSync(d)) return out;
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};

const hits = [];
const check = (file, text) => {
  const t = text.replace(KEEP, '');
  const m = BAD.exec(t);
  if (m) hits.push(`${file}: …${t.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ')}…`);
};

// 1) 소스 — 글자값 · 템플릿 글 · JSX 글만
let sources = 0;
for (const f of [...walk('src'), ...walk('functions')]) {
  if (!/\.(tsx?|jsx?|mjs)$/.test(f)) continue;
  sources++;
  const kind = /\.(tsx|jsx)$/.test(f) ? ts.ScriptKind.TSX : /\.ts$/.test(f) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, false, kind);
  const visit = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      check(f, node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// 2) json 값
const walkJson = (f, v, key) => {
  if (JSON_NOTE_KEYS.has(key)) return;
  if (typeof v === 'string') check(f, v);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walkJson(f, x, k);
};
for (const f of walk('src/data').filter((p) => extname(p) === '.json')) walkJson(f, JSON.parse(readFileSync(f, 'utf8')), '');

// 3) 그대로 나가는 글 파일
const TEXT = /\.(html|txt|xml|svg|webmanifest)$/;
for (const f of [...walk('dist'), ...walk('public'), 'index.html']) {
  if (TEXT.test(f) && existsSync(f)) check(f, readFileSync(f, 'utf8'));
}

if (hits.length) {
  console.error(`[banned-words-gate] FAIL ${hits.length}곳 — 「광고」(광고문의 제외) · 「부모님」 0 (대표님 말씀)`);
  for (const h of hits.slice(0, 30)) console.error('  ' + h);
  process.exit(1);
}
console.log(`[banned-words-gate] PASS — 소스 ${sources}개 · 화면 글 파일 · 두 낱말 0`);
