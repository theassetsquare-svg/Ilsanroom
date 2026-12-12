import { useEffect, useRef, useState, type FormEvent } from 'react';

const KINDS = [
  { value: 'inconvenient', label: '불편했어요' },
  { value: 'want', label: '이런 게 있으면 좋겠어요' },
  { value: 'wrong_info', label: '정보가 틀려요' },
  { value: 'other', label: '그 밖' },
];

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
    setBusy(true);
    setError('');
    ctrl.current = new AbortController();
    try {
      const res = await fetch('/api/wish', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, text: body, path: window.location.pathname, fingerprint: deviceId(), hp }),
        signal: ctrl.current.signal,
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && j.ok) {
        setDone(true);
        setText('');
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
        rows={4}
        maxLength={1000}
        placeholder="예: 우리 동네 가게도 넣어 주세요 · 글자가 작아서 읽기 힘들어요"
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
        disabled={busy}
        className="mt-3 rounded-full px-6 text-base font-bold"
        style={{ minHeight: 44, backgroundColor: busy ? '#A78BFA' : '#7C3AED', color: '#fff' }}
      >
        {busy ? '보내는 중…' : '보내기'}
      </button>
    </form>
  );
}
