import type { To } from 'react-router';

/** 경로만(쿼리 · 해시 없음) — 사이트 안 절대 경로면 끝에 `/` 를 붙인다. */
export declare function withSlash(pathname: string): string;
/** 주소 글자(쿼리 · 해시 포함) — `/search?q=a` → `/search/?q=a`. */
export declare function slashHref(href: string): string;
/** react-router 의 `to` — 경로만 다듬는다. */
export declare function slashTo<T extends To>(to: T): T;
/** 구조화 데이터 안의 우리 주소를 다듬은 새 값을 돌려준다. */
export declare function slashLdUrls<T>(node: T, origin?: string): T;
