#!/usr/bin/env node
/**
 * src/lib/slash-path.mjs 시험 — node scripts/slash-path-test.mjs
 * 끝 코드 0 = 전부 맞음 · 1 = 하나라도 틀림. 마지막 줄에 「통과 N · 실패 M」.
 */
import { withSlash, slashHref, slashTo, slashLdUrls } from '../src/lib/slash-path.mjs';

let pass = 0;
let fail = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function eq(name, got, want) {
  if (same(got, want)) { pass++; return; }
  fail++;
  console.log(`실패: ${name}\n  받은 값 ${JSON.stringify(got)}\n  바른 값 ${JSON.stringify(want)}`);
}

// 1) 붙이는 것
for (const [input, want] of [
  ['/nights', '/nights/'],
  ['/nights/busanmulnight', '/nights/busanmulnight/'],
  ['/region/부산 해운대/hoppa', '/region/부산 해운대/hoppa/'],
  ['/region/%EA%B0%95%EB%82%A8/hoppa', '/region/%EA%B0%95%EB%82%A8/hoppa/'],
  ['/tag/2.5차', '/tag/2.5차/'],           // 점이 있어도 파일 확장자가 아니면 쪽이다
  ['/u/kim.park', '/u/kim.park/'],
  ['/login', '/login/'],
]) eq(`withSlash(${input})`, withSlash(input), want);

// 2) 붙이지 않는 것(받은 그대로)
for (const input of [
  '/', '', '/nights/', '/sitemap.xml', '/robots.txt', '/og/nolcool-og.jpg', '/art/a.webp', '/manifest.webmanifest',
  '/api/search', '/api/cron/health', '//cdn.example.com/x', 'detail', '../up', './same', 'https://nolcool.com/nights',
  'mailto:a@b.c', 'tel:01000000000', '#top', '?q=1',
]) eq(`withSlash(${JSON.stringify(input)}) 그대로`, withSlash(input), input);
for (const input of [undefined, null, 3, {}]) eq(`withSlash(${String(input)}) 그대로`, withSlash(input), input);

// 3) 쿼리 · 해시가 붙은 글자
for (const [input, want] of [
  ['/search?q=부산', '/search/?q=부산'],
  ['/community/free?write=true', '/community/free/?write=true'],
  ['/nights#list', '/nights/#list'],
  ['/login?redirect=%2Fnights%2Fabc', '/login/?redirect=%2Fnights%2Fabc'],
  ['/search/?q=a', '/search/?q=a'],
  ['/?utm=1', '/?utm=1'],
  ['/#faq', '/#faq'],
  ['/sitemap.xml?x=1', '/sitemap.xml?x=1'],
  ['#only', '#only'],
  ['https://example.com/a?b', 'https://example.com/a?b'],
]) eq(`slashHref(${input})`, slashHref(input), want);

// 4) react-router 의 to
eq('slashTo 글자', slashTo('/hoppa'), '/hoppa/');
eq('slashTo 객체', slashTo({ pathname: '/hoppa', search: '?a=1', hash: '#x' }), { pathname: '/hoppa/', search: '?a=1', hash: '#x' });
{ const o = { pathname: '/hoppa/' }; eq('slashTo 이미 맞는 객체는 같은 객체', slashTo(o) === o, true); }
eq('slashTo 경로 없는 객체', slashTo({ search: '?a=1' }), { search: '?a=1' });
eq('slashTo 상대 경로', slashTo('..'), '..');
eq('slashTo 숫자', slashTo(-1), -1);

// 5) 구조화 데이터
const ld = {
  '@type': 'ItemList',
  url: 'https://nolcool.com/nights',
  description: '자세한 것은 https://nolcool.com/nights 에 있다',
  image: 'https://nolcool.com/og/nolcool-og.jpg',
  publisher: { '@id': 'https://nolcool.com/#organization', url: 'https://nolcool.com' },
  potentialAction: { target: { urlTemplate: 'https://nolcool.com/search?q={search_term_string}' } },
  sameAs: ['https://www.instagram.com/nolcool'],
  itemListElement: [
    { position: 1, url: 'https://nolcool.com/nights/busanmulnight' },
    { position: 2, item: 'https://nolcool.com/hoppa/' },
  ],
};
const before = JSON.stringify(ld);
eq('slashLdUrls', slashLdUrls(ld), {
  '@type': 'ItemList',
  url: 'https://nolcool.com/nights/',
  description: '자세한 것은 https://nolcool.com/nights 에 있다',
  image: 'https://nolcool.com/og/nolcool-og.jpg',
  publisher: { '@id': 'https://nolcool.com/#organization', url: 'https://nolcool.com' },
  potentialAction: { target: { urlTemplate: 'https://nolcool.com/search/?q={search_term_string}' } },
  sameAs: ['https://www.instagram.com/nolcool'],
  itemListElement: [
    { position: 1, url: 'https://nolcool.com/nights/busanmulnight/' },
    { position: 2, item: 'https://nolcool.com/hoppa/' },
  ],
});
eq('slashLdUrls 는 받은 것을 고치지 않는다', JSON.stringify(ld), before);
eq('slashLdUrls 하위 도메인은 그대로', slashLdUrls('https://nolcool.com.example/x'), 'https://nolcool.com.example/x');

console.log(`slash-path 시험: 통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
