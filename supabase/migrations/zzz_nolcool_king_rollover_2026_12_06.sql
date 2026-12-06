-- 놀쿨왕 이월 + 1등이 없을 때 양주 추첨 (대표님 2026-12-06 08:33)
--  · 1등(도전 자격을 채운 사람 가운데 점수 1등)이 없으면: 그달 글이나 댓글을 1개라도 쓴 분 중 2명을 추첨 → 양주 1병씩(가게는 당첨자가 고름)
--  · 1등이 없으면 룸 이용권은 다음 달로 넘어가 쌓인다(2장 → 3장 → …) · 1등이 나오면 다음 달은 1장부터
--  · 같은 달을 두 번 정하지 않는다(drawn_at) — 두 번 뽑기 · 두 번 이월 0
ALTER EVENT TRIGGER auto_secure_function_trigger DISABLE;
ALTER EVENT TRIGGER auto_rls_trigger DISABLE;

ALTER TABLE monthly_event_config ADD COLUMN IF NOT EXISTS rollover_count INTEGER NOT NULL DEFAULT 0;  -- 앞달에서 넘어온 룸 이용권 수

CREATE TABLE IF NOT EXISTS monthly_lucky_winners (
  month      TEXT NOT NULL,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  prize      TEXT NOT NULL DEFAULT '양주 1병',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (month, user_id)
);
ALTER TABLE monthly_lucky_winners ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE monthly_lucky_winners FROM anon, authenticated;

-- 달 설정: 그달 줄이 있으면 그 줄 · 없으면 앞달 기준을 물려받되 당첨 · 이월은 비운다 · 아무것도 없으면 기본값
CREATE OR REPLACE FUNCTION monthly_event_cfg(p_month TEXT)
RETURNS monthly_event_config
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT * FROM (
    SELECT c.month, c.min_posts, c.min_comments, c.min_share_visits, c.min_friends, c.prize_title, c.draw_method,
           c.winner_user_id, c.drawn_at, c.created_at, c.rollover_count
    FROM monthly_event_config c WHERE c.month = p_month
    UNION ALL
    SELECT p_month, c.min_posts, c.min_comments, c.min_share_visits, c.min_friends, NULL::text, c.draw_method,
           NULL::uuid, NULL::timestamptz, NOW(), 0
    FROM (SELECT * FROM monthly_event_config x WHERE x.month < p_month ORDER BY x.month DESC LIMIT 1) c
    WHERE NOT EXISTS (SELECT 1 FROM monthly_event_config y WHERE y.month = p_month)
    UNION ALL
    SELECT p_month, 5, 15, 10, 1, NULL::text, 'top', NULL::uuid, NULL::timestamptz, NOW(), 0
    WHERE NOT EXISTS (SELECT 1 FROM monthly_event_config z WHERE z.month <= p_month)
  ) t
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION monthly_event_cfg(TEXT) FROM PUBLIC, anon, authenticated;

-- 달 정보에 「룸 이용권 몇 장」(vouchers) 을 더한다(돌려주는 칸이 바뀌어 지우고 다시 만든다)
DROP FUNCTION IF EXISTS monthly_event_info(TEXT);
CREATE FUNCTION monthly_event_info(p_month TEXT DEFAULT NULL)
RETURNS TABLE (month TEXT, min_posts INTEGER, min_comments INTEGER, min_share_visits INTEGER, min_friends INTEGER,
               prize_title TEXT, draw_method TEXT, participants INTEGER, candidates INTEGER, winner_nickname TEXT,
               vouchers INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH m AS (SELECT COALESCE(p_month, to_char(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYY-MM')) AS month),
  cfg AS (SELECT (monthly_event_cfg(m.month)).* FROM m),
  st AS (SELECT s.* FROM m, monthly_member_stats(m.month) s)
  SELECT m.month, cfg.min_posts, cfg.min_comments, cfg.min_share_visits, cfg.min_friends,
         cfg.prize_title, cfg.draw_method,
         (SELECT COUNT(*)::int FROM st),
         (SELECT COUNT(*)::int FROM st WHERE st.posts >= cfg.min_posts AND st.comments >= cfg.min_comments
                                         AND st.share_visits >= cfg.min_share_visits AND st.friends >= cfg.min_friends),
         (SELECT up.nickname FROM user_profiles up
           WHERE cfg.month = m.month AND up.user_id = cfg.winner_user_id),
         1 + COALESCE(cfg.rollover_count, 0)
  FROM m, cfg;
$$;
REVOKE ALL ON FUNCTION monthly_event_info(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION monthly_event_info(TEXT) TO anon, authenticated;

-- 놀쿨왕 정하기(달이 끝난 뒤 한 번) — 1등이 있으면 1등 · 없으면 양주 2명 추첨 + 룸 이용권 이월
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

-- 양주 당첨 명단(닉네임만 · 누구나) · 내가 양주에 당첨된 달(로그인한 본인만 → 자랑하기)
CREATE OR REPLACE FUNCTION monthly_lucky(p_limit INTEGER DEFAULT 6)
RETURNS TABLE (month TEXT, nickname TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT w.month, up.nickname
  FROM monthly_lucky_winners w
  JOIN user_profiles up ON up.user_id = w.user_id
  ORDER BY w.month DESC, w.created_at
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 6), 1), 24);
$$;
REVOKE ALL ON FUNCTION monthly_lucky(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION monthly_lucky(INTEGER) TO anon, authenticated;

CREATE OR REPLACE FUNCTION my_lucky_months()
RETURNS TABLE (month TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT w.month FROM monthly_lucky_winners w
  WHERE w.user_id = auth.uid()
  ORDER BY w.month DESC;
$$;
REVOKE ALL ON FUNCTION my_lucky_months() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION my_lucky_months() TO authenticated;

ALTER EVENT TRIGGER auto_rls_trigger ENABLE;
ALTER EVENT TRIGGER auto_secure_function_trigger ENABLE;
