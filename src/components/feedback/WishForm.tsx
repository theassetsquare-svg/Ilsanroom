import { useEffect, useRef, useState, type FormEvent } from 'react';

const KINDS = [
  { value: 'inconvenient', label: '불편했어요' },
  { value: 'want', label: '이런 게 있으면 좋겠어요' },
  { value: 'wrong_info', label: '정보가 틀려요' },
  { value: 'other', label: '그 밖' },
  { value: 'story', label: '나이트 사연 보내기' },
];
// 나이트 사연(대표님 2026-12-20 07:02 「컨투쇼 같이」): 손님이 겪은 일을 글로만 받고, 이야기로 써도 된다는 표시가 있어야 보낸다.
const STORY_MAX = 950;

// 가게 정보 신고(VenueReportModal)와 같은 열쇠 — 한 기기는 한 이름으로 센다.
function deviceId(): string {
  try {
    const KEY = 'nolcool_report_fp_v1';
    let fp = localStorage.getItem(KEY);
    if (fp && fp.length >= 12) return fp;
    const rand = crypto.getRandomValues(new Uint8Array(16));
    fp = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY, fp);
    return fp;
  } catch {
    return 'fp-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  }
}

export default function WishForm() {
  const [kind, setKind] = useState('inconvenient');
  const [text, setText] = useState('');
  const [hp, setHp] = useState(''); // honeypot — 사람은 비워 둔다
  const [agree, setAgree] = useState(false);
  const isStory = kind === 'story';
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const body = text.trim();
    if (Array.from(body).length < 5) {
      setError('다섯 글자 이상 적어 주세요.');
      return;
    }
    if (isStory && Array.from(body).length > STORY_MAX) {
      setError(`사연은 ${STORY_MAX}자 안으로 적어 주세요.`);
      return;
    }
    if (isStory && !agree) {
      setError('「유튜브 · 놀쿨에 이야기로 써도 됩니다」에 표시해 주세요.');
      return;
    }
    setBusy(true);
    setError('');
    ctrl.current = new AbortController();
    try {
      const res = await fetch('/api/wish', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, text: body, path: window.location.pathname, fingerprint: deviceId(), hp, consent: isStory ? agree : undefined }),
        signal: ctrl.current.signal,
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && j.ok) {
        setDone(true);
        setText('');
        setAgree(false);
      } else {
        setError(j.error || '보내지 못했어요. 잠시 후 다시 해 주세요.');
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setError('보내지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.');
    }
    setBusy(false);
  };

  if (done) {
    return (
      <div role="status" className="text-base" style={{ color: '#111', lineHeight: 1.7 }}>
        <p>고맙습니다. 잘 받았어요. 한 줄 한 줄 읽고 고쳐 나가겠습니다.</p>
        <button
          type="button"
          onClick={() => setDone(false)}
          className="mt-1 text-base underline"
          style={{ minHeight: 44, color: '#6D28D9' }}
        >
          하나 더 적기
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset className="flex flex-wrap gap-2" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <legend className="sr-only">어떤 이야기인가요</legend>
        {KINDS.map((k) => {
          const on = kind === k.value;
          return (
            <label
              key={k.value}
              className="inline-flex cursor-pointer items-center rounded-full px-4 text-base focus-within:ring-2 focus-within:ring-[#8B5CF6]"
              style={{
                minHeight: 44,
                border: `1px solid ${on ? '#7C3AED' : '#D1D5DB'}`,
                backgroundColor: on ? '#F5F3FF' : '#fff',
                color: on ? '#6D28D9' : '#374151',
                fontWeight: on ? 700 : 400,
              }}
            >
              <input
                type="radio"
                name="wish-kind"
                value={k.value}
                checked={on}
                onChange={() => setKind(k.value)}
                className="sr-only"
              />
              {k.label}
            </label>
          );
        })}
      </fieldset>

      <label htmlFor="wish-text" className="sr-only">
        바라는 점 · 불편한 점
      </label>
      <textarea
        id="wish-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={isStory ? 6 : 4}
        maxLength={isStory ? STORY_MAX : 1000}
        placeholder={
          isStory
            ? '예: 나이트에서 처음 만난 사람과 사귀게 된 이야기, 그날 있었던 웃긴 일을 적어 주세요'
            : '예: 우리 동네 가게도 넣어 주세요 · 글자가 작아서 읽기 힘들어요'
        }
        className="mt-3 block w-full rounded-xl px-4 py-3 text-base"
        style={{ border: '1px solid #D1D5DB', color: '#111', lineHeight: 1.7, backgroundColor: '#fff' }}
      />

      {/* honeypot — 화면 밖 · 사람 눈과 키보드에는 안 잡힌다 */}
      <input
        type="text"
        name="wish_extra"
        value={hp}
        onChange={(e) => setHp(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }}
      />

      {isStory && (
        <div className="mt-2">
          <p className="text-base" style={{ color: '#111', lineHeight: 1.7 }}>
            실제 이름 · 얼굴은 나오지 않습니다. 글만 받아요(사진 · 전화번호는 받지 않아요).
          </p>
          <label className="mt-1 inline-flex cursor-pointer items-center gap-2 text-base" style={{ minHeight: 44, color: '#111' }}>
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
            유튜브 · 놀쿨에 이야기로 써도 됩니다
          </label>
        </div>
      )}

      <p className="mt-2 text-base" style={{ color: '#666', lineHeight: 1.7 }}>
        로그인 없이 보낼 수 있어요. 이름 · 연락처 같은 개인정보는 적지 마세요.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-base" style={{ color: '#B91C1C', lineHeight: 1.7 }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || (isStory && !agree)}
        className="mt-3 rounded-full px-6 text-base font-bold"
        style={{ minHeight: 44, backgroundColor: busy || (isStory && !agree) ? '#A78BFA' : '#7C3AED', color: '#fff' }}
      >
        {busy ? '보내는 중…' : '보내기'}
      </button>
    </form>
  );
}
