import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { getTemperatureLevel } from '@/lib/temperature';
import { trackEvent } from '@/lib/visitor-tracker';
import {
  loadMonthlyEvent, getMyShareCode, withShareCode, kstMonth, EVENT_SHARE_TEXT, EVENT_RULES_DEFAULT,
  type EventInfo, type RankRow, type MyProgress, type KingRow,
} from '@/lib/monthly-event';

/**
 * [놀쿨 · 이달의 엘리트 · 2026-12-06] 홈 — 한 달 기준 넷(글 · 댓글 · 공유로 온 사람 · 친구)을 채운 분 중 1명께 룸 이용권.
 *  - 대표님 07:44: 당첨된 분이 광고주 가게(홈 「예약담당이 있는 가게」) 중 가고 싶은 곳을 직접 고른다 · 초등학생도 알게 쉽게.
 *  - 숫자 · 점수는 서버에서 받는다. 못 받으면 이달 기준만 보여 준다(가짜 숫자 0).
 *  - 쉬운 글: GOV.UK 9살 기준 · 토스 해요체 / 진행 막대 + 「다음 할 일」: 도장 카드 실험(2006) · 스택오버플로 배지 연구(2013).
 *  - 공유하면 「놀쿨 이벤트 참여」 문구가 같이 나간다(추천 · 보증 심사지침 — 대가가 있는 공유 표시).
 */
type Loaded = { ok: boolean; info: EventInfo | null; top: RankRow[]; me: MyProgress | null; kings: KingRow[]; myKing: string | null; lucky: KingRow[]; myLucky: string | null };

export default function MonthlyEventBox() {
  const { user, loading } = useAuth();
  const [data, setData] = useState<Loaded | null>(null);
  const [myCode, setMyCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (loading) return;
    let alive = true;
    loadMonthlyEvent(!!user).then((d) => { if (alive) setData(d); });
    if (user) getMyShareCode().then((c) => { if (alive) setMyCode(c); });
    else setMyCode(null);
    return () => { alive = false; };
  }, [user, loading]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const rules = data?.info ?? EVENT_RULES_DEFAULT;
  const { m, last, left } = kstMonth();
  const month = data?.info?.month;
  const monthLabel = month ? `${Number(month.slice(5, 7))}월` : `${m}월`;
  const nextMonthLabel = `${(Number(monthLabel.replace('월', '')) % 12) + 1}월`; // 12월 → 1월
  const vouchers = Math.max(1, Number(data?.info?.vouchers ?? 1)); // 1등이 없던 달이 있으면 이월돼 쌓인 장수
  const prize = data?.info?.prize_title || `룸 이용권 ${vouchers}장`;
  const me = data?.me ?? null;

  const items = [
    { icon: '✍️', label: '글', v: me?.posts ?? 0, min: rules.min_posts, unit: '개', tip: '30자 넘게 쓰기' },
    { icon: '💬', label: '댓글', v: me?.comments ?? 0, min: rules.min_comments, unit: '개', tip: '5자 넘게 달기' },
    { icon: '🔗', label: '공유로 온 사람', v: me?.share_visits ?? 0, min: rules.min_share_visits, unit: '명', tip: '내 주소로 들어온 사람' },
    { icon: '👫', label: '친구', v: me?.friends ?? 0, min: rules.min_friends, unit: '명', tip: '가입하고 글·댓글 1개' },
  ];
  const next = me ? items.find((it) => it.v < it.min) : undefined;

  const showShops = () => document.getElementById('home-ad-showcase-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // king · lucky = 당첨된 분의 「자랑하기」(당첨 사실을 글에 밝힘 — 추천 · 보증 심사지침)
  const share = async (kind: 'invite' | 'king' | 'lucky' = 'invite') => {
    const url = withShareCode(`${window.location.origin}/?utm_source=share&utm_medium=member&utm_campaign=nolcool_king`, myCode);
    const mon = (v: string | null | undefined) => (v ? `${Number(v.slice(5, 7))}월` : '');
    const text = kind === 'king'
      ? `놀쿨 이벤트 당첨 — 나 ${mon(data?.myKing)} 놀쿨왕 됐다 👑 룸 이용권 받았어!`
      : kind === 'lucky'
        ? `놀쿨 이벤트 당첨 — 나 ${mon(data?.myLucky)} 놀쿨 추첨 당첨 🎁`
        : myCode ? `${EVENT_SHARE_TEXT} — 이번 달 놀쿨왕 도전 중! 같이 하자` : '놀쿨에서 같이 보자';
    trackEvent('share_click', { channel: kind === 'invite' ? 'monthly_event' : `nolcool_${kind}_brag` });
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text, url }); } catch { /* 공유 창을 닫음 */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('아래 글을 길게 눌러 복사하세요', `${text} ${url}`);
    }
  };

  return (
    <section
      className="px-4 pt-4 pb-2 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto"
      style={{ minHeight: data ? undefined : 360 }}
      data-nc-event="monthly-elite"
      aria-labelledby="nc-monthly-elite-title"
    >
      <div className="rounded-2xl border border-neon-border bg-neon-surface p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="nc-monthly-elite-title" className="text-[20px] font-black leading-tight text-neon-text">
            👑 이번 달 {monthLabel} 놀쿨왕
          </h2>
          <span className="shrink-0 rounded-full bg-yellow-300 px-2.5 py-1 text-[14px] font-black" style={{ color: '#000' }} title={`${m}월 ${last}일 밤 12시 마감`}>
            {left > 0 ? `D-${left}` : 'D-DAY'}
          </span>
        </div>

        {data?.myKing && (
          <div className="mb-2 rounded-xl border border-yellow-300/60 bg-yellow-300/15 px-3 py-2.5">
            <p className="text-[16px] font-black text-neon-text">👑 축하해요! {Number(data.myKing.slice(5, 7))}월 놀쿨왕이에요</p>
            <button
              type="button"
              onClick={() => share('king')}
              className="mt-1.5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-yellow-300 px-4 text-[16px] font-black text-black transition active:scale-[0.98]"
            >
              친구들에게 자랑하기
            </button>
            <Link to="/my/prize" className="mt-1.5 flex min-h-[48px] w-full items-center justify-center rounded-xl border-2 border-yellow-300 px-4 text-[16px] font-black text-neon-text">🎟️ 내 당첨권 보기</Link>
          </div>
        )}
        {data?.myLucky && (
          <div className="mb-2 rounded-xl border border-yellow-300/60 bg-yellow-300/15 px-3 py-2.5">
            <p className="text-[16px] font-black text-neon-text">🎁 축하해요! {Number(data.myLucky.slice(5, 7))}월 추첨에 당첨됐어요</p>
            <button
              type="button"
              onClick={() => share('lucky')}
              className="mt-1.5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-yellow-300 px-4 text-[16px] font-black text-black transition active:scale-[0.98]"
            >
              친구들에게 자랑하기
            </button>
            <Link to="/my/prize" className="mt-1.5 flex min-h-[48px] w-full items-center justify-center rounded-xl border-2 border-yellow-300 px-4 text-[16px] font-black text-neon-text">🎟️ 내 당첨권 보기</Link>
          </div>
        )}
        {data && data.kings.length > 0 && (
          <p className="mb-2 rounded-lg bg-neon-bg px-3 py-2 text-[15px] leading-[1.7] text-neon-text">
            👑 놀쿨왕 명예의 전당: {data.kings.map((k) => `${Number(k.month.slice(5, 7))}월 ${k.nickname}`).join(' · ')}
          </p>
        )}
        {data && data.lucky.length > 0 && (
          <p className="mb-2 rounded-lg bg-neon-bg px-3 py-2 text-[15px] leading-[1.7] text-neon-text">
            🎁 추첨 당첨: {data.lucky.map((k) => `${Number(k.month.slice(5, 7))}월 ${k.nickname}`).join(' · ')}
          </p>
        )}

        <p className="text-[17px] font-bold leading-[1.6] text-neon-text">
          4가지를 다 하면 도전 자격 ✅
          <br />
          그중 <span className="text-neon-primary">점수 1등</span>이 놀쿨왕!
        </p>

        <div className="mt-2.5 rounded-xl border border-yellow-300/50 bg-yellow-300/10 px-3 py-2.5 text-neon-text">
          <p className="text-[17px] font-black">🎁 1등 상품: {prize}{vouchers > 1 ? ' (이월!)' : ''}</p>
          <p className="text-[15px] leading-[1.6]">가게는 1등이 직접 골라요.</p>
          <p className="mt-1.5 text-[15px] font-bold leading-[1.6]">🎁 1등이 없으면? 글·댓글을 1개라도 쓴 분 중 2명 추첨 → 가게 서비스</p>
          <p className="text-[15px] leading-[1.6]">🔁 그리고 룸 이용권은 다음 달 1등에게 넘어가요(이월) — {monthLabel}에 1등이 없으면 {nextMonthLabel} 1등은 {vouchers + 1}장</p>
          <button
            type="button"
            onClick={showShops}
            className="mt-0.5 flex min-h-[44px] items-center text-[15px] font-bold text-neon-primary underline"
          >
            고를 수 있는 가게 보기 ↑
          </button>
        </div>

        <p className="mt-3 text-[16px] font-black text-neon-text">이렇게 하면 돼요</p>
        <ul className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.map((it) => {
            const pct = Math.min(100, it.min > 0 ? Math.round((it.v / it.min) * 100) : 100);
            const done = !!me && it.v >= it.min;
            return (
              <li key={it.label} className="rounded-xl bg-neon-bg px-3 py-2.5">
                <p className="text-[16px] font-bold leading-snug text-neon-text">{done ? '✅' : it.icon} {it.label}</p>
                <p className="text-[20px] font-black leading-tight text-neon-primary">
                  {me ? `${it.v}/` : ''}{it.min}{it.unit}
                </p>
                <p className="mt-0.5 text-[14px] leading-snug text-neon-text-subtle">{it.tip}</p>
                {me && (
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-neon-border" aria-hidden="true">
                    <div className="h-full rounded-full bg-neon-primary" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {user ? (
          <div className="mt-3 rounded-xl bg-neon-bg px-3 py-2.5 text-[16px] leading-[1.7] text-neon-text">
            <p>
              내 점수 <b>{me?.score ?? 0}점</b>{me?.my_rank ? ` · 지금 ${me.my_rank}위` : ''}
            </p>
            {me?.qualified ? (
              <p className="font-bold text-neon-primary">✅ 도전 자격 완료! 이제 점수 1등만 하면 놀쿨왕이에요.</p>
            ) : next ? (
              <p className="font-bold text-neon-primary">
                👉 다음 할 일: {next.label} {next.min - next.v}{next.unit} 더
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mt-3">
            <Link
              to="/login"
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-neon-primary px-4 text-[16px] font-black transition hover:opacity-90 active:scale-[0.98]"
              style={{ color: '#fff' }}
            >
              로그인하고 참여하기
            </Link>
            <p className="mt-1 text-center text-[14px] text-neon-text-subtle">로그인해야 내 점수가 쌓여요.</p>
          </div>
        )}

        <div className="mt-3">
          <p className="mb-1.5 text-[16px] font-black text-neon-text">{monthLabel} 놀쿨왕 순위 · 점수 높은 순</p>
          {data === null ? (
            <p className="text-[15px] text-neon-text-subtle">불러오는 중…</p>
          ) : !data.ok ? (
            <p className="text-[15px] text-neon-text-subtle">순위를 잠시 불러오지 못했어요. 조금 뒤에 다시 보여 드려요.</p>
          ) : data.top.length === 0 ? (
            <p className="text-[15px] leading-[1.7] text-neon-text-subtle">
              아직 이번 달 점수가 있는 분이 없어요. 지금 글 하나 쓰면 1위예요.{' '}
              <Link to="/community/free?write=true" className="inline-flex min-h-[44px] items-center font-bold text-neon-primary underline">
                글 쓰러 가기
              </Link>
            </p>
          ) : (
            <ol className="space-y-1">
              {data.top.map((r) => {
                const lv = getTemperatureLevel(Number(r.temperature ?? 36.5));
                return (
                  <li key={`${r.rnk}-${r.nickname}`} className="flex items-center justify-between gap-2 rounded-lg bg-neon-bg px-3 py-2 text-[16px]">
                    <span className="min-w-0 truncate text-neon-text">
                      <b className="mr-1.5">{r.rnk}</b>
                      <span title={lv.name} aria-label={lv.name}>{lv.emoji}</span> {r.nickname}
                      {r.qualified && <span className="ml-1 text-[13px] text-neon-primary">4가지 완료</span>}
                    </span>
                    <span className="shrink-0 font-bold text-neon-text">{r.score}점</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {user && (
          <>
            <button
              type="button"
              onClick={() => share()}
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-neon-primary px-4 text-[16px] font-bold text-white transition hover:opacity-90 active:scale-[0.98]"
            >
              {copied ? '복사했어요' : '내 주소 공유하고 점수 받기'}
            </button>
            <p className="mt-1 text-center text-[14px] text-neon-text-subtle">내 주소로 들어온 사람 1명 = 1점</p>
          </>
        )}

        <details className="mt-3 text-[15px] text-neon-text-subtle">
          <summary className="flex min-h-[44px] cursor-pointer items-center font-bold text-neon-text">자세한 규칙 보기</summary>
          <ul className="mt-1 list-disc space-y-1.5 pl-5 leading-[1.7]">
            <li>언제: 매달 1일 0시부터 그달 마지막 날 밤 12시까지예요(한국 시간).</li>
            <li>점수: 글 1개 10점(200자가 넘으면 10점 더) · 댓글 1개 1점 · 내 주소로 들어온 사람 1명 1점 · 친구 1명 15점.</li>
            <li>안 세는 것: 30자보다 짧은 글, 5자보다 짧은 댓글, 같은 글 여러 번, 숨겨진 글, 10초 안에 나간 방문, 블로그 · 카페 · 검색으로 들어온 방문. 공유는 한 사람당 하루 10명까지만 세요.</li>
            <li>친구: 내 주소로 들어와 가입하고, 19세 확인을 하고, 글이나 댓글을 1개 이상 쓴 분이에요.</li>
            <li>놀쿨왕 정하기: 4가지를 다 한 분 중 점수 1등이 놀쿨왕이에요. 점수가 같으면 그중에서 추첨해요. 운영자 · 가게 계정은 빠져요.</li>
            <li>이월: 그달 놀쿨왕이 없으면 룸 이용권은 다음 달 놀쿨왕에게 넘어가요. 예) 12월에 없으면 1월 놀쿨왕은 2장, 1월에도 없으면 2월 놀쿨왕은 3장. 놀쿨왕이 나오면 쌓인 장수를 전부 받고, 그다음 달은 다시 1장부터예요.</li>
            <li>놀쿨왕이 없는 달: 그달 글이나 댓글을 1개라도 쓴 분 중 2명을 추첨해 가게 서비스를 챙겨 드려요. 가게는 당첨된 분이 「예약담당이 있는 가게」 중에서 고르고, 무엇을 드리는지는 당첨된 분께 따로 알려 드려요. 그 가게 안에서만 쓸 수 있어요(집으로 보내지 않아요).</li>
            <li>상품: {prize}. 발표 날 놀쿨에 있는 「예약담당이 있는 가게」 중에서 1등이 한 곳을 골라요. 가는 날은 그 가게와 정해요.</li>
            <li>발표: 달이 끝나면 바로 정하고, 이 자리의 「놀쿨왕 명예의 전당」 · 「추첨 당첨」 줄에 닉네임으로 올려요.</li>
            <li>당첨권: 놀쿨에 로그인하면 「내 당첨권」 화면에 생겨요. 가게를 고른 뒤 가게 담당에게 그 화면을 보여 주세요. 시계 초가 움직이는 진짜 화면만 되고, 캡처 · 녹화는 안 돼요. 담당자가 「사용 완료」를 누르면 그 한 장은 끝나요.</li>
            <li>표시: 점수가 걸린 공유라서, 공유할 때 「{EVENT_SHARE_TEXT}」 글이 같이 나가요.</li>
            <li>세금: 경품에는 세금이 생길 수 있어요. 당첨되면 따로 알려 드려요. 이용권 · 추첨 서비스는 19세 이상만 쓸 수 있어요.</li>
            <li>다음 달 숫자는 달이 시작하기 전에 이 자리에 먼저 알려 드려요.</li>
          </ul>
        </details>
      </div>
    </section>
  );
}
