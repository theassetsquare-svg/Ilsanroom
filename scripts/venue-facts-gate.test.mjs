import test from 'node:test';
import assert from 'node:assert/strict';
import { claimedGu, claimedDays, openDays, check } from './venue-facts-gate.mjs';
const cake = '월요일: 휴무일 / 화요일: 휴무일 / 수요일: 휴무일 / 목요일: 휴무일 / 금요일: 오후 10:00 ~ 오전 4:00 / 토요일: 오후 10:00 ~ 오전 4:00 / 일요일: 휴무일';
test('자리로 말한 구만 센다', () => {
  assert.deepEqual(claimedGu('대구 중구 동성로2가, 약전골목 사이네.'), ['중구']);
  assert.deepEqual(claimedGu('광주MGM나이트는 남구에 박힌 대형 댄스홀이다.'), ['남구']);
  assert.deepEqual(claimedGu('서구 비산동에서 시내버스 한 번이면 도착한다.'), []);
  assert.deepEqual(claimedGu('관악구 봉천동 고개를 넘어오는 단골이 있어요.'), []);
});
test('요일', () => {
  assert.deepEqual(claimedDays('목~토 새벽까지'), ['목', '금', '토']);
  assert.deepEqual(claimedDays('목요일부터 토요일 밤 10시에'), ['목', '금', '토']);
  assert.equal(claimedDays('금·토 밤 10시부터'), null);
  assert.deepEqual(openDays(cake), ['금', '토']);
  assert.equal(openDays('오후 7시~새벽 5시'), null);
});
test('어긋나면 잡고 맞으면 지나간다', () => {
  const v = { slug: 'x', address: '대구 북구 칠곡중앙대로 435', openHours: cake };
  assert.equal(check(v, ['대구 중구 동성로2가 사이네.', '목~토 새벽까지']).length, 2);
  assert.equal(check(v, ['대구 북구 칠곡중앙대로 435에 있다.', '금~토 밤 10시부터']).length, 0);
});
