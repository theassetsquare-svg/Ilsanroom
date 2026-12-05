import { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { useAuth } from '@/hooks/useAuth';
import { getMyShareCode, withShareCode, EVENT_SHARE_TEXT } from '@/lib/monthly-event';

export default function MyReferralsPage() {
  useDocumentMeta(
    '내 추천 링크 — 친구 초대하고 같이 보기',
    '내 추천 링크를 카카오톡·문자·SNS로 공유. 친구가 가입해 글이나 댓글을 남기면 「이달의 엘리트」 점수(친구 15점)가 쌓입니다(놀쿨 이벤트 참여).'
  );

  const [copied, setCopied] = useState(false);
  const { user, loading } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (loading || !user) return;
    let alive = true;
    getMyShareCode().then((c) => { if (alive) setCode(c); });
    return () => { alive = false; };
  }, [user, loading]);
  // [이달의 엘리트 2026-12-06] 회원마다 서버가 준 공유 코드(?nc=) — 옛 브라우저 저장 코드(/welcome?ref=)는 아무 데서도 세지 않아 바꿈
  const referralUrl = code ? withShareCode(`${window.location.origin}/?utm_source=invite&utm_medium=member`, code) : '';

  const copyLink = useCallback(() => {
    if (!referralUrl) return;
    navigator.clipboard.writeText(`${EVENT_SHARE_TEXT} ${referralUrl}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [referralUrl]);

  const share = useCallback(() => {
    if (!referralUrl) return;
    const message = `${EVENT_SHARE_TEXT} — 놀쿨에서 단골만 아는 후기 보고 가자`;
    if (navigator.share) {
      navigator.share({ title: '놀쿨 추천', text: message, url: referralUrl });
    } else {
      navigator.clipboard.writeText(`${message} ${referralUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [referralUrl]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-2 text-center text-3xl font-bold">친구에게 놀쿨 공유</h1>
      <p className="mb-8 text-center text-neon-muted">
        같이 갈 친구한테 링크 한 번 보내봐
      </p>

      {/* [이달의 엘리트 2026-12-06] 추천 보상 표시(추천 · 보증 심사지침) — 보상이 생겨서 조건 · 기간을 첫머리에 적는다 */}
      <section className="mb-8 rounded-2xl border border-neon-primary/20 bg-neon-surface p-6 text-center" data-nc-reward="monthly-elite">
        <p className="text-base font-bold text-neon-primary">추천 보상: 「이달의 엘리트」 점수 — 친구 1명당 15점</p>
        <p className="mt-2 text-sm text-neon-muted">
          내 링크로 들어와 가입하고 19세 확인을 마친 뒤 글이나 댓글을 하나라도 남긴 친구만 셉니다. 한 달 기준(글 · 댓글 · 공유로 온 사람 · 친구)을
          모두 채운 분 중 한 분께 광고주 가게 룸 이용권을 드립니다(점수만큼 기회 · 매달 1일 새로 시작). 공유할 때 「{EVENT_SHARE_TEXT}」 문구가 함께 보내집니다.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 font-bold">내 추천 링크</h2>
        <div className="flex items-stretch gap-2 rounded-xl border border-neon-border bg-neon-bg p-2">
          <input
            type="text"
            readOnly
            value={referralUrl || (user ? '만드는 중…' : '로그인하면 생겨요')}
            className="min-w-0 flex-1 rounded-lg bg-transparent px-3 py-2 text-sm"
          />
          <button
            onClick={copyLink}
            className="whitespace-nowrap rounded-lg bg-neon-primary px-4 py-2 text-sm font-bold text-white transition hover:opacity-90"
          >
            {copied ? '복사됨!' : '복사'}
          </button>
        </div>
        <p className="mt-2 text-xs text-neon-muted">{code ? `내 코드: ${code}` : user ? '링크를 만드는 중…' : <Link to="/login" className="font-bold text-neon-primary underline">로그인하면 내 공유 링크가 생겨요</Link>}</p>
      </section>

      <section className="mb-8">
        <button
          onClick={share}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-neon-primary px-4 py-3 text-base font-bold text-white transition hover:opacity-90"
        >
          <span className="text-xl">📤</span>
          <span>친구에게 공유하기</span>
        </button>
      </section>

      <section>
        <h2 className="mb-4 text-center text-xl font-bold">공유 방법</h2>
        <div className="grid grid-cols-3 gap-4 text-center">
          {[
            { step: '1', title: '링크 복사', desc: '위 추천 링크를 복사' },
            { step: '2', title: '친구에게 전달', desc: '카카오톡·문자·SNS로 전송' },
            { step: '3', title: '함께 사용', desc: '친구도 같은 페이지에서 후기 확인' },
          ].map((s) => (
            <div key={s.step}>
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-neon-primary text-lg font-bold text-white">
                {s.step}
              </div>
              <p className="text-sm font-bold">{s.title}</p>
              <p className="text-xs text-neon-muted">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
