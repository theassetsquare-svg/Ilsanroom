-- 2026-12-13 — Supabase "Disk IO Budget" 경고 대응
-- 공식 문서(Database Advisor lint 0005_unused_index): 쓰지 않는 인덱스는
-- 행을 넣을 때마다 함께 써져서 디스크 IO를 먹음 → 지움.
-- 2026-11-28 ~ 12-13 통계에서 조회(스캔) 0번인 인덱스만 지움.
-- created_at·session·type 인덱스와 기본키는 그대로 둠 (실제로 쓰임).
-- 되돌리기: 해당 CREATE INDEX 문을 다시 실행하면 됨 (create_page_events.sql 등).
DROP INDEX IF EXISTS public.idx_rum_page;
DROP INDEX IF EXISTS public.idx_page_events_path;
DROP INDEX IF EXISTS public.idx_page_events_source;
DROP INDEX IF EXISTS public.idx_page_events_utm_campaign;
DROP INDEX IF EXISTS public.idx_page_events_device;
DROP INDEX IF EXISTS public.idx_page_events_user;
