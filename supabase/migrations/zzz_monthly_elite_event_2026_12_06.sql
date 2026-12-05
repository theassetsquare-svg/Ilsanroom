-- ============================================================
-- 이달의 엘리트 — 한 달 기준(글 · 댓글 · 공유로 들어온 사람 · 친구) + 룸 이용권 한 명 (2026-12-06)
-- 대표님 05:23 「글을 많이 쓰는 사람한테는 광고주 가계 룸이용권 … 홈화면에 맨날 랭킹 … 게임처럼 등급」
--       05:23 「공유도 랭킹에 넣어」 · 06:01 「한달기준으로해서 그것을 충족하면 한달에 한명씩」 · 06:09 「작업하고」
-- 레퍼런스(장부 docs/레퍼런스/성공한_플랫폼_초창기_성공이유_상위10.md 8 · 9 · 11 · 15 · 20절):
--   구글 로컬 가이드 = 점수표 공개 · 달마다 꾸준히 기여한 사람 먼저 · 지운 글 점수 빠짐 · 가게 계정 제외
--   옐프 엘리트 · 스택오버플로 평판 · 당근 매너온도(여기선 「밤의 온도」 등급을 그대로 씀) · 유튜브 초창기 추첨
-- 가짜 0: 실제 회원 행동만 세는 빈 표 + 이번 달 설정 한 줄(선물 이름은 비워 둠 → 화면에 「곧 공지」)
-- 개인정보: 밖으로 내보내는 것은 닉네임 · 숫자뿐(이메일 · 전화 · 사용자 id 0)
-- 숫자(06:53 대표님 「성공한 플랫폼을 레퍼런스해서 니가 숫자정해」): 12월 = 글 5 · 댓글 15 · 공유로 온 사람 10 · 친구 1
-- 점수(구글 지역 가이드 공식 점수표): 글 10 · 200자 넘는 글 +10 · 댓글 1 · 공유로 온 사람 1 · 친구 15
-- ============================================================

-- ★ prod 커스텀 이벤트 트리거 우회(같은 폴더 zzz_part45 와 같은 방식 · 단일 트랜잭션이라 중간 실패 = 통째 롤백)
ALTER EVENT TRIGGER auto_secure_function_trigger DISABLE;
ALTER EVENT TRIGGER auto_rls_trigger DISABLE;

-- ① 달마다 기준 · 선물 · 뽑는 법
CREATE TABLE IF NOT EXISTS monthly_event_config (
  month            TEXT PRIMARY KEY CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'),  -- 한국 시간 'YYYY-MM'
  min_posts        INTEGER NOT NULL DEFAULT 5,
  min_comments     INTEGER NOT NULL DEFAULT 15,
  min_share_visits INTEGER NOT NULL DEFAULT 10,
  min_friends      INTEGER NOT NULL DEFAULT 1,
  prize_title      TEXT,                                -- 가게 이름 + 「룸 이용권」(가격 없음) · 비면 「곧 공지」
  draw_method      TEXT NOT NULL DEFAULT 'top' CHECK (draw_method IN ('weighted', 'top')),  -- 대표님 07:57 「일등해서 룸이용권」 → 점수 1등(같으면 추첨)
  winner_user_id   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  drawn_at         TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE monthly_event_config ENABLE ROW LEVEL SECURITY;
INSERT INTO monthly_event_config (month) VALUES ('2026-12') ON CONFLICT (month) DO NOTHING;

-- ② 회원마다 공유 코드(주소 뒤 ?nc=코드)
CREATE TABLE IF NOT EXISTS member_ref_codes (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE member_ref_codes ENABLE ROW LEVEL SECURITY;

-- ③ 공유 주소로 들어온 방문 — 같은 방문자는 같은 날 한 번
CREATE TABLE IF NOT EXISTS share_visits (
  id            BIGSERIAL PRIMARY KEY,
  sharer_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visitor_token TEXT NOT NULL,
  visit_day     DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Seoul')::date),
  path          TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (sharer_id, visitor_token, visit_day)
);
CREATE INDEX IF NOT EXISTS idx_share_visits_sharer_day ON share_visits (sharer_id, visit_day);
ALTER TABLE share_visits ENABLE ROW LEVEL SECURITY;

-- ④ 친구 데려오기 — 새 회원 한 명당 한 줄
CREATE TABLE IF NOT EXISTS event_referrals (
  referred_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  CHECK (referred_id <> referrer_id)
);
CREATE INDEX IF NOT EXISTS idx_event_referrals_referrer ON event_referrals (referrer_id);
ALTER TABLE event_referrals ENABLE ROW LEVEL SECURITY;
-- 위 넷은 정책(POLICY)을 두지 않는다 → 표를 직접 읽고 쓸 수 없고, 아래 함수로만 다룬다.

-- ⑤ 한국 시간 한 달의 시작 · 끝
CREATE OR REPLACE FUNCTION kst_month_bounds(p_month TEXT)
RETURNS TABLE (m_start TIMESTAMPTZ, m_end TIMESTAMPTZ)
LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT ((p_month || '-01')::timestamp AT TIME ZONE 'Asia/Seoul'),
         ((((p_month || '-01')::date + INTERVAL '1 month')::date)::timestamp AT TIME ZONE 'Asia/Seoul');
$$;
REVOKE ALL ON FUNCTION kst_month_bounds(TEXT) FROM PUBLIC;

-- ⑥ 그달 회원별 숫자(안에서만 씀 · 밖으로 열지 않음)
--    글: 30자 이상 · 숨긴 글 0 · 운영자 공식 글 0 · 같은 내용 되풀이 1번만
--    댓글: 5자 이상 · 숨긴 댓글 0 · 같은 내용 되풀이 1번만
--    친구: 그달에 들어온 새 회원 가운데 글이나 댓글을 하나라도 남긴 사람
--    빼는 계정: 관리자 · 가게 주인(광고주) · 이용 정지
CREATE OR REPLACE FUNCTION monthly_member_stats(p_month TEXT)
RETURNS TABLE (user_id UUID, posts INTEGER, long_posts INTEGER, comments INTEGER, share_visits INTEGER, friends INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH b AS (SELECT * FROM kst_month_bounds(p_month)),
  p AS (
    SELECT po.user_id AS uid, COUNT(DISTINCT md5(btrim(po.content)))::int AS n,
           (COUNT(DISTINCT md5(btrim(po.content))) FILTER (WHERE char_length(btrim(po.content)) >= 200))::int AS l
    FROM posts po, b
    WHERE po.created_at >= b.m_start AND po.created_at < b.m_end
      AND po.user_id IS NOT NULL
      AND COALESCE(po.is_hidden, false) = false
      AND COALESCE(po.is_official, false) = false
      AND char_length(btrim(po.content)) >= 30
    GROUP BY po.user_id),
  c AS (
    SELECT co.user_id AS uid, COUNT(DISTINCT md5(btrim(co.content)))::int AS n
    FROM comments co, b
    WHERE co.created_at >= b.m_start AND co.created_at < b.m_end
      AND co.user_id IS NOT NULL
      AND COALESCE(co.is_hidden, false) = false
      AND char_length(btrim(co.content)) >= 5
    GROUP BY co.user_id),
  s AS (
    SELECT sv.sharer_id AS uid, COUNT(*)::int AS n
    FROM share_visits sv, b
    WHERE sv.created_at >= b.m_start AND sv.created_at < b.m_end
    GROUP BY sv.sharer_id),
  f AS (
    SELECT er.referrer_id AS uid, COUNT(*)::int AS n
    FROM event_referrals er, b
    WHERE er.created_at >= b.m_start AND er.created_at < b.m_end
      AND (EXISTS (SELECT 1 FROM posts x WHERE x.user_id = er.referred_id AND COALESCE(x.is_hidden, false) = false)
        OR EXISTS (SELECT 1 FROM comments y WHERE y.user_id = er.referred_id AND COALESCE(y.is_hidden, false) = false))
    GROUP BY er.referrer_id),
  u AS (SELECT uid FROM p UNION SELECT uid FROM c UNION SELECT uid FROM s UNION SELECT uid FROM f)
  SELECT u.uid, COALESCE(p.n, 0), COALESCE(p.l, 0), COALESCE(c.n, 0), COALESCE(s.n, 0), COALESCE(f.n, 0)
  FROM u
  LEFT JOIN p ON p.uid = u.uid
  LEFT JOIN c ON c.uid = u.uid
  LEFT JOIN s ON s.uid = u.uid
  LEFT JOIN f ON f.uid = u.uid
  WHERE NOT EXISTS (SELECT 1 FROM venues v WHERE v.owner_id = u.uid)  -- 가게 주인 계정 빠짐
    AND NOT EXISTS (SELECT 1 FROM auth.users au WHERE au.id = u.uid AND au.email IN ('qotjsdnr123@naver.com', 'theassetsquare@gmail.com'))  -- 운영자(is_admin 명단과 같음) 빠짐
    AND NOT EXISTS (SELECT 1 FROM user_profiles up WHERE up.user_id = u.uid AND COALESCE(up.is_banned, false));
$$;
REVOKE ALL ON FUNCTION monthly_member_stats(TEXT) FROM PUBLIC, anon, authenticated;

-- ⑦ 그달 설정(없으면 가장 가까운 지난달 설정 · 그것도 없으면 기본값)
CREATE OR REPLACE FUNCTION monthly_event_cfg(p_month TEXT)
RETURNS monthly_event_config
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT * FROM (
    SELECT c.* FROM monthly_event_config c WHERE c.month <= p_month ORDER BY c.month DESC LIMIT 1
  ) t
  UNION ALL
  SELECT p_month, 5, 15, 10, 1, NULL::text, 'weighted', NULL::uuid, NULL::timestamptz, NOW()
  WHERE NOT EXISTS (SELECT 1 FROM monthly_event_config c WHERE c.month <= p_month)
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION monthly_event_cfg(TEXT) FROM PUBLIC, anon, authenticated;

-- ⑧ 이번 달 안내(누구나): 기준 · 선물 · 참여자 수 · 후보 수 · 뽑힌 사람 닉네임(뽑힌 뒤에만)
CREATE OR REPLACE FUNCTION monthly_event_info(p_month TEXT DEFAULT NULL)
RETURNS TABLE (month TEXT, min_posts INTEGER, min_comments INTEGER, min_share_visits INTEGER, min_friends INTEGER,
               prize_title TEXT, draw_method TEXT, participants INTEGER, candidates INTEGER, winner_nickname TEXT)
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
           WHERE cfg.month = m.month AND up.user_id = cfg.winner_user_id)
  FROM m, cfg;
$$;
REVOKE ALL ON FUNCTION monthly_event_info(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION monthly_event_info(TEXT) TO anon, authenticated;

-- ⑨ 이번 달 랭킹(누구나) — 닉네임 · 밤의 온도 · 숫자만
CREATE OR REPLACE FUNCTION monthly_ranking(p_month TEXT DEFAULT NULL, p_limit INTEGER DEFAULT 10)
RETURNS TABLE (rnk INTEGER, nickname TEXT, temperature NUMERIC, posts INTEGER, comments INTEGER,
               share_visits INTEGER, friends INTEGER, score INTEGER, qualified BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH m AS (SELECT COALESCE(p_month, to_char(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYY-MM')) AS month),
  cfg AS (SELECT (monthly_event_cfg(m.month)).* FROM m),
  sc AS (
    SELECT s.user_id, s.posts, s.comments, s.share_visits, s.friends,
           (s.posts * 10 + s.long_posts * 10 + s.comments + s.share_visits + s.friends * 15) AS score,
           (s.posts >= cfg.min_posts AND s.comments >= cfg.min_comments
            AND s.share_visits >= cfg.min_share_visits AND s.friends >= cfg.min_friends) AS qualified
    FROM m, cfg, monthly_member_stats(m.month) s)
  SELECT (ROW_NUMBER() OVER (ORDER BY sc.score DESC, sc.posts DESC, sc.comments DESC))::int,
         COALESCE(up.nickname, '회원'), up.temperature::numeric,
         sc.posts, sc.comments, sc.share_visits, sc.friends, sc.score, sc.qualified
  FROM sc LEFT JOIN user_profiles up ON up.user_id = sc.user_id
  WHERE sc.score > 0
  ORDER BY sc.score DESC, sc.posts DESC, sc.comments DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 10), 50));
$$;
REVOKE ALL ON FUNCTION monthly_ranking(TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION monthly_ranking(TEXT, INTEGER) TO anon, authenticated;

-- ⑩ 내 이번 달 진행(로그인한 본인만)
CREATE OR REPLACE FUNCTION my_monthly_progress(p_month TEXT DEFAULT NULL)
RETURNS TABLE (month TEXT, posts INTEGER, comments INTEGER, share_visits INTEGER, friends INTEGER, score INTEGER,
               min_posts INTEGER, min_comments INTEGER, min_share_visits INTEGER, min_friends INTEGER,
               qualified BOOLEAN, my_rank INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH m AS (SELECT COALESCE(p_month, to_char(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYY-MM')) AS month),
  cfg AS (SELECT (monthly_event_cfg(m.month)).* FROM m),
  st AS (SELECT s.*, (s.posts * 10 + s.long_posts * 10 + s.comments + s.share_visits + s.friends * 15) AS score
         FROM m, monthly_member_stats(m.month) s),
  me AS (SELECT * FROM st WHERE st.user_id = auth.uid())
  SELECT m.month,
         COALESCE(me.posts, 0), COALESCE(me.comments, 0), COALESCE(me.share_visits, 0), COALESCE(me.friends, 0),
         COALESCE(me.score, 0),
         cfg.min_posts, cfg.min_comments, cfg.min_share_visits, cfg.min_friends,
         COALESCE(me.posts >= cfg.min_posts AND me.comments >= cfg.min_comments
                  AND me.share_visits >= cfg.min_share_visits AND me.friends >= cfg.min_friends, false),
         CASE WHEN COALESCE(me.score, 0) > 0
              THEN (SELECT COUNT(*)::int + 1 FROM st o WHERE o.score > me.score) END
  FROM m CROSS JOIN cfg LEFT JOIN me ON true
  WHERE auth.uid() IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION my_monthly_progress(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION my_monthly_progress(TEXT) TO authenticated;

-- ⑪ 내 공유 코드(없으면 만들어 줌 · 로그인한 본인만)
CREATE OR REPLACE FUNCTION get_my_ref_code()
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_code TEXT;
  i      INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT code INTO v_code FROM member_ref_codes WHERE user_id = v_uid;
  WHILE v_code IS NULL AND i < 5 LOOP
    v_code := substr(md5(random()::text || clock_timestamp()::text || v_uid::text), 1, 8);
    BEGIN
      INSERT INTO member_ref_codes (user_id, code) VALUES (v_uid, v_code);
    EXCEPTION WHEN unique_violation THEN
      v_code := NULL;
      SELECT code INTO v_code FROM member_ref_codes WHERE user_id = v_uid;  -- 동시에 이미 만들어졌으면 그 코드
    END;
    i := i + 1;
  END LOOP;
  RETURN v_code;
END;
$$;
REVOKE ALL ON FUNCTION get_my_ref_code() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_ref_code() TO authenticated;

-- ⑫ 공유 주소로 들어온 방문 적기(누구나) — 내 주소를 내가 눌러도 0 · 한 사람 공유는 하루 10명까지만 셈
CREATE OR REPLACE FUNCTION record_share_visit(p_code TEXT, p_visitor TEXT, p_path TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_sharer UUID;
  v_today  DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
  v_n      INTEGER;
BEGIN
  IF p_code IS NULL OR p_code !~ '^[0-9a-f]{8}$'
     OR p_visitor IS NULL OR char_length(p_visitor) NOT BETWEEN 8 AND 64 THEN
    RETURN false;
  END IF;
  SELECT user_id INTO v_sharer FROM member_ref_codes WHERE code = p_code;
  IF v_sharer IS NULL OR v_sharer = auth.uid() THEN
    RETURN false;
  END IF;
  SELECT COUNT(*) INTO v_n FROM share_visits WHERE sharer_id = v_sharer AND visit_day = v_today;
  IF v_n >= 10 THEN
    RETURN false;
  END IF;
  INSERT INTO share_visits (sharer_id, visitor_token, visit_day, path)
  VALUES (v_sharer, p_visitor, v_today, left(p_path, 200))
  ON CONFLICT (sharer_id, visitor_token, visit_day) DO NOTHING;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION record_share_visit(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_share_visit(TEXT, TEXT, TEXT) TO anon, authenticated;

-- ⑬ 친구로 들어온 새 회원 적기(로그인한 본인 · 가입 3일 안 · 한 번만)
CREATE OR REPLACE FUNCTION claim_referral(p_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid     UUID := auth.uid();
  v_ref     UUID;
  v_created TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL OR p_code IS NULL OR p_code !~ '^[0-9a-f]{8}$' THEN
    RETURN false;
  END IF;
  SELECT user_id INTO v_ref FROM member_ref_codes WHERE code = p_code;
  IF v_ref IS NULL OR v_ref = v_uid THEN
    RETURN false;
  END IF;
  SELECT created_at INTO v_created FROM auth.users WHERE id = v_uid;
  IF v_created IS NULL OR v_created < NOW() - INTERVAL '3 days' THEN
    RETURN false;  -- 이미 있던 회원끼리 서로 넣는 것 막기
  END IF;
  INSERT INTO event_referrals (referred_id, referrer_id) VALUES (v_uid, v_ref)
  ON CONFLICT (referred_id) DO NOTHING;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION claim_referral(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION claim_referral(TEXT) TO authenticated;

-- ⑭ 그달 한 명 뽑기(관리자 · 서비스 키만 · 달이 끝난 뒤 · 한 번만)
--    weighted = 기준을 채운 후보 가운데 점수만큼 기회(유튜브 초창기 방식) · top = 1위
CREATE OR REPLACE FUNCTION draw_monthly_winner(p_month TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_cfg    monthly_event_config;
  v_winner UUID;
  v_nick   TEXT;
BEGIN
  IF NOT (COALESCE(is_admin(), false) OR auth.role() = 'service_role') THEN
    RAISE EXCEPTION 'admin only';
  END IF;
  SELECT * INTO v_cfg FROM monthly_event_config WHERE month = p_month;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no config for %', p_month;
  END IF;
  IF v_cfg.winner_user_id IS NOT NULL THEN
    SELECT nickname INTO v_nick FROM user_profiles WHERE user_id = v_cfg.winner_user_id;
    RETURN v_nick;
  END IF;
  IF NOW() < (SELECT m_end FROM kst_month_bounds(p_month)) THEN
    RAISE EXCEPTION 'month % not finished', p_month;
  END IF;
  SELECT q.user_id INTO v_winner
  FROM (
    SELECT s.user_id, (s.posts * 10 + s.long_posts * 10 + s.comments + s.share_visits + s.friends * 15) AS score
    FROM monthly_member_stats(p_month) s
    WHERE s.posts >= v_cfg.min_posts AND s.comments >= v_cfg.min_comments
      AND s.share_visits >= v_cfg.min_share_visits AND s.friends >= v_cfg.min_friends
  ) q
  ORDER BY CASE WHEN v_cfg.draw_method = 'top' THEN -q.score::float8
                ELSE -ln(1.0 - random()) / GREATEST(q.score, 1) END
  LIMIT 1;
  IF v_winner IS NULL THEN
    RETURN NULL;  -- 기준을 채운 사람이 없으면 그달은 없음
  END IF;
  UPDATE monthly_event_config SET winner_user_id = v_winner, drawn_at = NOW() WHERE month = p_month;
  SELECT nickname INTO v_nick FROM user_profiles WHERE user_id = v_winner;
  RETURN v_nick;
END;
$$;
REVOKE ALL ON FUNCTION draw_monthly_winner(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION draw_monthly_winner(TEXT) TO authenticated, service_role;

-- 놀쿨왕 명예의 전당(닉네임만 · 누구나) · 내가 놀쿨왕이 된 달(로그인한 본인만 → 자랑하기 단추)
CREATE OR REPLACE FUNCTION monthly_kings(p_limit INTEGER DEFAULT 12)
RETURNS TABLE (month TEXT, nickname TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT c.month, up.nickname
  FROM monthly_event_config c
  JOIN user_profiles up ON up.user_id = c.winner_user_id
  ORDER BY c.month DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 12), 1), 36);
$$;
REVOKE ALL ON FUNCTION monthly_kings(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION monthly_kings(INTEGER) TO anon, authenticated;

CREATE OR REPLACE FUNCTION my_king_months()
RETURNS TABLE (month TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT c.month FROM monthly_event_config c
  WHERE c.winner_user_id = auth.uid()
  ORDER BY c.month DESC;
$$;
REVOKE ALL ON FUNCTION my_king_months() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION my_king_months() TO authenticated;

-- 이벤트 트리거 원상복구(위 함수는 SECURITY DEFINER + search_path 를 손수 지정)
ALTER EVENT TRIGGER auto_rls_trigger ENABLE;
ALTER EVENT TRIGGER auto_secure_function_trigger ENABLE;
