-- =============================================
-- site_wishes — 손님이 적는 「바라는 점 · 불편한 점」 (2026-12-13)
-- 대표님 2026-12-13 03:49: 「사람들이 사이트에 와서 원하는거 불편한거등등 사람들 의견을 받을수 있게 넣으라고」
--
-- 더하기만 한다(있는 표 · 정책은 건드리지 않는다). 되돌리기 = DROP TABLE public.site_wishes;
-- 쓰기는 Pages Function(/api/wish · service_role)만. 손님(anon)은 읽기 · 쓰기 모두 불가.
-- 읽기 · 상태 고침은 관리자만(다른 관리자 표와 같은 public.is_admin()).
-- 개인정보: 이름 · 연락처 칸 없음. IP 는 그날만 통하는 해시(ip_hash)로만 넣는다.
-- =============================================

CREATE TABLE IF NOT EXISTS public.site_wishes (
  id          BIGSERIAL PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('inconvenient', 'want', 'wrong_info', 'other')),
  body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 5 AND 1000),
  page_path   TEXT,
  fingerprint TEXT NOT NULL,
  ip_hash     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'done')),
  admin_note  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_wishes_created ON public.site_wishes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_wishes_fp      ON public.site_wishes(fingerprint, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_wishes_ip      ON public.site_wishes(ip_hash, created_at DESC);

ALTER TABLE public.site_wishes ENABLE ROW LEVEL SECURITY;

-- 익명 insert 금지 (Pages Function service_role 경유만)
DROP POLICY IF EXISTS site_wishes_no_anon_insert ON public.site_wishes;
CREATE POLICY site_wishes_no_anon_insert ON public.site_wishes FOR INSERT TO anon WITH CHECK (false);

DROP POLICY IF EXISTS site_wishes_admin_read ON public.site_wishes;
CREATE POLICY site_wishes_admin_read ON public.site_wishes FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS site_wishes_admin_update ON public.site_wishes;
CREATE POLICY site_wishes_admin_update ON public.site_wishes FOR UPDATE TO authenticated
  USING (public.is_admin());

NOTIFY pgrst, 'reload schema';
