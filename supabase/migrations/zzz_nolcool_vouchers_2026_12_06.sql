-- 놀쿨왕 · 양주 당첨권 (대표님 2026-12-06 09:01 「양주도 룸이용권처럼 휴대폰으로 이미지로 … 담당한테 보여주면 … 캡쳐하거나 복사해서 쓰지 못하게 … 그한장만 쓰고 폐기」)
--  · 당첨권은 사진 파일이 아니라 놀쿨 「내 당첨권」 화면(로그인한 본인만) — 카카오 선물하기 「같이쓰기」(계정 안에서 사용 여부 실시간)
--  · 한 장 = 한 번: 고유 번호 + 서버가 「썼다」를 적는다(애플 월렛 1회용 쿠폰) · 쓴 뒤 / 폐기 뒤엔 다시 못 씀
--  · 캡처로는 못 쓰게: 화면이 살아 있음(초 시계 · 흐르는 무늬 · 15초마다 바뀌는 확인 숫자 — 티켓마스터 SafeTix · 구글 월렛) — 씨앗(seed)은 본인 화면에만
--  · 놀쿨왕 · 양주가 정해지는 순간(draw_monthly_winner) 당첨권이 자동으로 생긴다
ALTER EVENT TRIGGER auto_secure_function_trigger DISABLE;
ALTER EVENT TRIGGER auto_rls_trigger DISABLE;

CREATE TABLE IF NOT EXISTS event_vouchers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT NOT NULL UNIQUE,                                  -- 당첨권 번호(화면 표시)
  seed        TEXT NOT NULL,                                         -- 15초 확인 숫자 씨앗(본인 화면에만)
  month       TEXT NOT NULL CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'),
  kind        TEXT NOT NULL CHECK (kind IN ('room', 'liquor')),      -- room = 룸 이용권 · liquor = 양주
  qty         INTEGER NOT NULL DEFAULT 1 CHECK (qty >= 1),           -- 룸 이용권 장수(이월 포함) · 양주는 1
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_slug  TEXT CHECK (venue_slug IS NULL OR venue_slug ~ '^[a-z0-9-]{2,80}$'),  -- 당첨자가 고른 가게
  status      TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'used', 'void')),
  issued_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at     TIMESTAMPTZ,
  UNIQUE (month, kind, user_id)
);
ALTER TABLE event_vouchers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE event_vouchers FROM anon, authenticated;  -- 정책 0 → 표를 직접 못 읽음 · 아래 함수로만

-- 당첨권 만들기(안에서만 · 같은 달 · 같은 상품 · 같은 사람은 한 장)
CREATE OR REPLACE FUNCTION issue_event_voucher(p_month TEXT, p_kind TEXT, p_qty INTEGER, p_user UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  i INTEGER := 0;
BEGIN
  LOOP
    BEGIN
      INSERT INTO event_vouchers (code, seed, month, kind, qty, user_id)
      VALUES (upper(substr(md5(random()::text || clock_timestamp()::text || p_user::text), 1, 8)),
              md5(random()::text || clock_timestamp()::text || p_month),
              p_month, p_kind, GREATEST(COALESCE(p_qty, 1), 1), p_user)
      ON CONFLICT (month, kind, user_id) DO NOTHING;
      RETURN;
    EXCEPTION WHEN unique_violation THEN  -- 번호가 겹치면 다시
      i := i + 1;
      IF i > 5 THEN RAISE; END IF;
    END;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION issue_event_voucher(TEXT, TEXT, INTEGER, UUID) FROM PUBLIC, anon, authenticated;

-- 놀쿨왕 정하기 — 정해지는 순간 당첨권도 만든다(나머지는 zzz_nolcool_king_rollover 와 같음)
CREATE OR REPLACE FUNCTION draw_monthly_winner(p_month TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_cfg    monthly_event_config;
  v_winner UUID;
  v_nick   TEXT;
  v_next   TEXT;
  v_lucky  TEXT;
BEGIN
  IF NOT (COALESCE(is_admin(), false) OR auth.role() = 'service_role') THEN
    RAISE EXCEPTION 'admin only';
  END IF;
  IF NOW() < (SELECT m_end FROM kst_month_bounds(p_month)) THEN
    RAISE EXCEPTION 'month % not finished', p_month;
  END IF;

  -- 이벤트를 열기 전 달(2026-12 앞)은 정하지 않는다 — 손으로 돌려도 옛 달이 이월을 만들지 않게
  IF NOT EXISTS (SELECT 1 FROM monthly_event_config c WHERE c.month <= p_month) THEN
    RAISE EXCEPTION 'event not running in %', p_month;
  END IF;
  -- 그달 줄을 확정(없으면 물려받은 기준으로 만든다)
  v_cfg := monthly_event_cfg(p_month);
  INSERT INTO monthly_event_config (month, min_posts, min_comments, min_share_visits, min_friends, prize_title, draw_method, rollover_count)
  VALUES (p_month, v_cfg.min_posts, v_cfg.min_comments, v_cfg.min_share_visits, v_cfg.min_friends, v_cfg.prize_title, v_cfg.draw_method, COALESCE(v_cfg.rollover_count, 0))
  ON CONFLICT (month) DO NOTHING;
  SELECT * INTO v_cfg FROM monthly_event_config WHERE month = p_month FOR UPDATE;

  IF v_cfg.drawn_at IS NOT NULL OR v_cfg.winner_user_id IS NOT NULL THEN  -- 이미 정한 달은 그대로(두 번 뽑기 · 두 번 이월 0)
    SELECT nickname INTO v_nick FROM user_profiles WHERE user_id = v_cfg.winner_user_id;
    RETURN COALESCE(v_nick, 'already drawn (no king)');
  END IF;

  SELECT q.user_id INTO v_winner
  FROM (
    SELECT s.user_id, (s.posts * 10 + s.long_posts * 10 + s.comments + s.share_visits + s.friends * 15) AS score
    FROM monthly_member_stats(p_month) s
    WHERE s.posts >= v_cfg.min_posts AND s.comments >= v_cfg.min_comments
      AND s.share_visits >= v_cfg.min_share_visits AND s.friends >= v_cfg.min_friends
  ) q
  ORDER BY CASE WHEN v_cfg.draw_method = 'top' THEN -q.score::float8
                ELSE -ln(1.0 - random()) / GREATEST(q.score, 1) END,
           random()
  LIMIT 1;

  v_next := to_char(((p_month || '-01')::date + INTERVAL '1 month'), 'YYYY-MM');

  IF v_winner IS NOT NULL THEN
    UPDATE monthly_event_config SET winner_user_id = v_winner, drawn_at = NOW() WHERE month = p_month;
    INSERT INTO monthly_event_config (month, min_posts, min_comments, min_share_visits, min_friends, draw_method, rollover_count)
    VALUES (v_next, v_cfg.min_posts, v_cfg.min_comments, v_cfg.min_share_visits, v_cfg.min_friends, v_cfg.draw_method, 0)
    ON CONFLICT (month) DO UPDATE SET rollover_count = 0;
    PERFORM issue_event_voucher(p_month, 'room', 1 + COALESCE(v_cfg.rollover_count, 0), v_winner);  -- 당첨권(룸 이용권 N장)
    SELECT nickname INTO v_nick FROM user_profiles WHERE user_id = v_winner;
    RETURN v_nick;
  END IF;

  -- 1등이 없음: 글이나 댓글을 1개라도 쓴 분 중 2명 → 양주 1병씩
  INSERT INTO monthly_lucky_winners (month, user_id)
  SELECT p_month, s.user_id FROM monthly_member_stats(p_month) s
  WHERE s.posts + s.comments >= 1
  ORDER BY random()
  LIMIT 2
  ON CONFLICT DO NOTHING;
  PERFORM issue_event_voucher(p_month, 'liquor', 1, w.user_id) FROM monthly_lucky_winners w WHERE w.month = p_month;  -- 당첨권(양주 1병)
  UPDATE monthly_event_config SET drawn_at = NOW() WHERE month = p_month;
  -- 룸 이용권은 다음 달로 넘어가 쌓인다
  INSERT INTO monthly_event_config (month, min_posts, min_comments, min_share_visits, min_friends, draw_method, rollover_count)
  VALUES (v_next, v_cfg.min_posts, v_cfg.min_comments, v_cfg.min_share_visits, v_cfg.min_friends, v_cfg.draw_method, COALESCE(v_cfg.rollover_count, 0) + 1)
  ON CONFLICT (month) DO UPDATE SET rollover_count = EXCLUDED.rollover_count;
  SELECT string_agg(up.nickname, ', ') INTO v_lucky
  FROM monthly_lucky_winners w JOIN user_profiles up ON up.user_id = w.user_id WHERE w.month = p_month;
  RETURN 'no king · lucky: ' || COALESCE(v_lucky, '-');
END;
$$;
REVOKE ALL ON FUNCTION draw_monthly_winner(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION draw_monthly_winner(TEXT) TO authenticated, service_role;

-- 내 당첨권(로그인한 본인만) — server_now = 서버 시각(휴대폰 시계를 바꿔도 화면 시계는 서버 기준)
CREATE OR REPLACE FUNCTION my_vouchers()
RETURNS TABLE (id UUID, code TEXT, seed TEXT, month TEXT, kind TEXT, qty INTEGER, venue_slug TEXT, status TEXT,
               issued_at TIMESTAMPTZ, used_at TIMESTAMPTZ, nickname TEXT, server_now TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT v.id, v.code, v.seed, v.month, v.kind, v.qty, v.venue_slug, v.status, v.issued_at, v.used_at,
         (SELECT up.nickname FROM user_profiles up WHERE up.user_id = v.user_id), NOW()
  FROM event_vouchers v
  WHERE v.user_id = auth.uid()
  ORDER BY v.issued_at DESC;
$$;
REVOKE ALL ON FUNCTION my_vouchers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION my_vouchers() TO authenticated;

-- 가게 고르기(본인 · 아직 안 쓴 당첨권만 · 쓰기 전까지 바꿀 수 있음)
CREATE OR REPLACE FUNCTION choose_voucher_venue(p_id UUID, p_slug TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9-]{2,80}$' THEN
    RETURN false;
  END IF;
  UPDATE event_vouchers SET venue_slug = p_slug
  WHERE id = p_id AND user_id = auth.uid() AND status = 'issued';
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION choose_voucher_venue(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION choose_voucher_venue(UUID, TEXT) TO authenticated;

-- 사용 완료(가게 담당이 당첨자 화면에서 2초 꾹) — 한 번만 · 가게를 고른 뒤에만 · 그 뒤로는 다시 못 씀
CREATE OR REPLACE FUNCTION use_event_voucher(p_id UUID)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_at TIMESTAMPTZ;
BEGIN
  UPDATE event_vouchers SET status = 'used', used_at = NOW()
  WHERE id = p_id AND user_id = auth.uid() AND status = 'issued' AND venue_slug IS NOT NULL
  RETURNING used_at INTO v_at;
  RETURN v_at;  -- NULL = 이미 썼거나 · 폐기됐거나 · 가게를 아직 안 고름
END;
$$;
REVOKE ALL ON FUNCTION use_event_voucher(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION use_event_voucher(UUID) TO authenticated;

-- 대표님 폐기(관리자 · 서비스 키만) — 번호로 한 장을 바로 못 쓰게
CREATE OR REPLACE FUNCTION admin_void_voucher(p_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (COALESCE(is_admin(), false) OR auth.role() = 'service_role') THEN
    RAISE EXCEPTION 'admin only';
  END IF;
  UPDATE event_vouchers SET status = 'void' WHERE code = upper(btrim(p_code)) AND status = 'issued';
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION admin_void_voucher(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_void_voucher(TEXT) TO authenticated, service_role;

ALTER EVENT TRIGGER auto_rls_trigger ENABLE;
ALTER EVENT TRIGGER auto_secure_function_trigger ENABLE;
