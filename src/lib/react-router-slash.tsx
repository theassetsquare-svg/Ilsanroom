/**
 * `react-router-dom` 덧씌움 — 사이트 안 링크 · 쪽 옮기기의 주소 끝에 `/` 를 붙인다. (2026-12-13)
 *
 * 어떻게 걸려 있나
 *  - vite.config.ts 의 alias 가 `react-router-dom` 을 이 파일로 돌린다.
 *    그래서 `import { Link, useNavigate } from 'react-router-dom'` 이라고 쓴 모든 파일(새로 만드는 파일 포함)이 저절로 이 파일을 쓴다.
 *  - 이 파일은 진짜 꾸러미 `react-router`(= react-router-dom 이 다시 내보내는 바로 그것)에서 전부 받아 그대로 다시 내보내고,
 *    주소를 받는 넷(Link · NavLink · Navigate · useNavigate)만 감싼다.
 *
 * 왜 한 곳에서 막나
 *  - `to="/nights"` 처럼 끝에 `/` 없는 글자가 138곳, 변수로 만든 주소는 더 많다. 한 곳씩 고치면 새 파일에서 다시 생긴다.
 *  - 까닭 · 붙이지 않는 주소는 src/lib/slash-path.mjs 머리글에 있다.
 */
import { forwardRef, useCallback } from 'react';
import {
  Link as RRLink,
  NavLink as RRNavLink,
  Navigate as RRNavigate,
  useNavigate as rrUseNavigate,
} from 'react-router';
import type { LinkProps, NavLinkProps, NavigateProps, NavigateFunction, NavigateOptions, To } from 'react-router';
import { slashTo } from './slash-path';

export * from 'react-router';
export { HydratedRouter, RouterProvider } from 'react-router/dom';
export type { RouterProviderProps } from 'react-router/dom';

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, ...rest }, ref) {
  return <RRLink ref={ref} to={slashTo(to)} {...rest} />;
});

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink({ to, ...rest }, ref) {
  return <RRNavLink ref={ref} to={slashTo(to)} {...rest} />;
});

export function Navigate({ to, ...rest }: NavigateProps) {
  return <RRNavigate to={slashTo(to)} {...rest} />;
}

/** navigate('/nights') → '/nights/' · navigate(-1) 같은 숫자는 그대로 */
export function useNavigate(): NavigateFunction {
  const navigate = rrUseNavigate();
  return useCallback(
    ((to: To | number, options?: NavigateOptions) =>
      typeof to === 'number' ? navigate(to) : navigate(slashTo(to), options)) as NavigateFunction,
    [navigate],
  );
}
