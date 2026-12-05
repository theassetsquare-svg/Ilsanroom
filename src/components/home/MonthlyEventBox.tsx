import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { getTemperatureLevel } from '@/lib/temperature';
import { trackEvent } from '@/lib/visitor-tracker';
import {
  loadMonthlyEvent, getMyShareCode, withShareCode, EVENT_SHARE_TEXT,
  type EventInfo, type RankRow, type MyProgress,
} from '@/lib/monthly-event';

/**
 * [놀쿨 · 이달의 엘리트 · 2026-12-06] 홈 — 한 달 기준 넷(글 · 댓글 · 공유로 온 사람 · 친구)을 채운 분 중 한 분께 룸 이용권.
 *  - 숫자 · 점수는 서버(monthly_event_config · monthly_ranking)에서 받는다. 못 받으면 12월 기준을 그대로 보여 준다(가짜 숫자 0).
 *  - 공유하면 「놀쿨 이벤트 참여」 문구가 같이 나간다(추천 · 보증 심사지침 — 대가가 있는 공유 표시).
 */
const DEFAULT_RULES = { min_posts: 5, min_comments: 15, min_share_visits: 10, min_friends: 1 };
type Loaded = { ok: boolean; info: EventInfo | null; top: RankRow[]; me: MyProgress | null };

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

  const rules = data?.info ?? DEFAULT_RULES;
  const month = data?.info?.month;
  const monthLabel = month ? `${Number(month.slice(5, 7))}월` : '이번 달';
  const prize = data?.info?.prize_title || '광고주 가게 룸 이용권 — 가게 이름은 곧 알려 드려요';
  const me = data?.me ?? null;

  const items = [
    { label: '글', v: me?.posts ?? 0, min: rules.min_posts, unit: '개' },
    { label: '댓글', v: me?.comments ?? 0, min: rules.min_comments, unit: '개' },
    { label: '공유로 온 사람', v: me?.share_visits ?? 0, min: rules.min_share_visits, unit: '명' },
    { label: '친구', v: me?.friends ?? 0, min: rules.min_friends, unit: '명' },
  ];

  const share = async () => {
    const url = withShareCode(`${window.location.origin}/?utm_source=share&utm_medium=member&utm_campaign=monthly_elite`, myCode);
    const text = myCode ? `${EVENT_SHARE_TEXT} — 놀쿨에서 같이 보자` : '놀쿨에서 같이 보자';
    trackEvent('share_click', { channel: 'monthly_event' });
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
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="nc-monthly-elite-title" className="text-[17px] font-black text-neon-text">
            🏆 {monthLabel} 이달의 엘리트
          </h2>
          <span className="text-[13px] text-neon-text-subtle">매달 1일 새로 시작</span>
        </div>
        <p className="text-[15px] leading-relaxed text-neon-text">
          아래 넷을 모두 채운 분 중 <b className="text-neon-primary">한 분</b>께 <b>{prize}</b>
        </p>

        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.map((it) => {
            const pct = Math.min(100, it.min > 0 ? Math.round((it.v / it.min) * 100) : 100);
            return (
              <li key={it.label} className="rounded-xl bg-neon-bg px-3 py-2">
                <div className="flex items-baseline justify-between gap-2 text-[14px]">
                  <span className="text-neon-text">{it.label}</span>
                  <span className="font-bold text-neon-text">{user ? `${it.v}/` : ''}{it.min}{it.unit}</span>
                </div>
                {user && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neon-border" aria-hidden="true">
                    <div className="h-full rounded-full bg-neon-primary" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {user ? (
          <p className="mt-2 text-[14px] text-neon-text-subtle">
            내 점수 {me?.score ?? 0}점{me?.my_rank ? ` · 지금 ${me.my_rank}위` : ''}{me?.qualified ? ' · ✅ 기준을 다 채웠어요' : ''}
          </p>
        ) : (
          <p className="mt-2 text-[14px]">
            <Link to="/login" className="inline-flex min-h-[44px] items-center font-bold text-neon-primary underline">
              로그인하고 내 점수 보기
            </Link>
          </p>
        )}

        <div className="mt-3">
          <p className="mb-1.5 text-[14px] font-bold text-neon-text">{monthLabel} 순위</p>
          {data === null ? (
            <p className="text-[14px] text-neon-text-subtle">불러오는 중…</p>
          ) : !data.ok ? (
            <p className="text-[14px] text-neon-text-subtle">순위를 잠시 불러오지 못했어요. 조금 뒤에 다시 보여 드려요.</p>
          ) : data.top.length === 0 ? (
            <p className="text-[14px] text-neon-text-subtle">
              아직 이번 달 점수가 있는 분이 없어요. 지금 글 하나 쓰면 1위예요.{' '}
              <Link to="/community" className="font-bold text-neon-primary underline">글 쓰러 가기</Link>
            </p>
          ) : (
            <ol className="space-y-1">
              {data.top.map((r) => {
                const lv = getTemperatureLevel(Number(r.temperature ?? 36.5));
                return (
                  <li key={`${r.rnk}-${r.nickname}`} className="flex items-center justify-between gap-2 rounded-lg bg-neon-bg px-3 py-2 text-[15px]">
                    <span className="min-w-0 truncate text-neon-text">
                      <b className="mr-1.5">{r.rnk}</b>
                      <span title={lv.name} aria-label={lv.name}>{lv.emoji}</span> {r.nickname}
                      {r.qualified && <span className="ml-1 text-[12px] text-neon-primary">기준 달성</span>}
                    </span>
                    <span className="shrink-0 font-bold text-neon-text">{r.score}점</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <button
          type="button"
          onClick={share}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-neon-primary px-4 text-[16px] font-bold text-white transition hover:opacity-90 active:scale-[0.98]"
        >
          {copied ? '복사했어요' : user ? '친구에게 공유하고 점수 받기' : '친구에게 놀쿨 알려 주기'}
        </button>
        {!user && (
          <p className="mt-1 text-center text-[13px] text-neon-text-subtle">로그인하고 공유하면 들어온 사람 수가 내 점수가 돼요</p>
        )}

        <details className="mt-3 text-[14px] text-neon-text-subtle">
          <summary className="flex min-h-[44px] cursor-pointer items-center font-bold text-neon-text">자세한 규칙 · 표시 사항</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
            <li>기간: 매달 1일 0시 ~ 말일 24시(한국 시간). 다음 달 숫자는 달이 시작하기 전에 이 자리에 먼저 알려 드려요.</li>
            <li>점수: 글 10점(200자가 넘으면 10점 더) · 댓글 1점 · 공유로 들어온 사람 1점 · 친구 15점.</li>
            <li>세지 않는 것: 30자보다 짧은 글 · 5자보다 짧은 댓글 · 같은 글 되풀이 · 숨겨진 글 · 10초 안에 나간 방문 · 블로그 · 카페 · 검색에서 온 방문. 공유는 한 사람당 하루 10명까지만 세요.</li>
            <li>친구: 내 공유 주소로 들어와 가입하고 19세 확인을 마친 뒤 글이나 댓글을 하나라도 남긴 분.</li>
            <li>뽑기: 넷을 다 채운 분 중에서 점수만큼 기회를 드려 한 분을 뽑아요. 운영자 · 가게 주인 계정은 빠져요. 결과는 닉네임으로만 알려 드려요.</li>
            <li>표시: 공유 · 친구 초대가 점수가 되는 이벤트라, 공유할 때 「{EVENT_SHARE_TEXT}」 문구가 함께 보내져요.</li>
            <li>경품에는 세금(제세공과금)이 생길 수 있어요. 당첨되시면 처리 방법을 따로 알려 드려요. 이용권은 19세 이상만 쓸 수 있어요.</li>
          </ul>
        </details>
      </div>
    </section>
  );
}
