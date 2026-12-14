import { SITE_URL } from "./site-url.js";

export const HOME_PATH = "/";
export const ABOUT_PATH = "/about";

export const canonicalRedirectPath = (pathname) => {
  if (/^\/home\/?$/.test(pathname)) return HOME_PATH;
  if (pathname === `${ABOUT_PATH}/`) return ABOUT_PATH;
  return null;
};

export const canonicalRedirectTarget = (url) => {
  const path = canonicalRedirectPath(url.pathname);
  return path ? `${SITE_URL}${path}${url.search}` : null;
};
