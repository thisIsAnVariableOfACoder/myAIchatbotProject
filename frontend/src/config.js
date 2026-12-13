function normalizeBaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function parseBooleanLike(value) {
  if (typeof value === 'boolean') return value;
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') return false;
  return undefined;
}

const runtimeApiBase = normalizeBaseUrl(
  typeof window !== 'undefined' ? window.__API_BASE__ : ''
);
const envApiBase = normalizeBaseUrl(import.meta.env.VITE_API_BASE);
const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
const isLocalhost = /^(localhost|127\.0\.0\.1)$/i.test(hostname);
const isGithubPages = /(^|\.)github\.io$/i.test(hostname);

const isInvalidGithubApiBase = isGithubPages && /(^|\.)github\.io$/i.test(String(runtimeApiBase || envApiBase));

function isLocalApiBase(url) {
  if (!url) return false;
  try {
    return /^(localhost|127\.0\.0\.1)$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

const fallbackApiBase = isLocalhost ? 'http://localhost:3001' : '';
// On localhost (Vite dev), never let the production runtime-config redirect
// Auth/API calls to a deployed backend. Localhost always means the local
// backend unless VITE_API_BASE / an explicitly local runtime URL says so.
const localhostApiBase = envApiBase || (isLocalApiBase(runtimeApiBase) ? runtimeApiBase : '') || fallbackApiBase;
const configuredApiBase = isInvalidGithubApiBase
  ? ''
  : (isLocalhost ? localhostApiBase : (runtimeApiBase || envApiBase || fallbackApiBase));

const runtimeOfflineRaw = typeof window !== 'undefined' ? window.__IS_OFFLINE__ : undefined;
const runtimeOffline = parseBooleanLike(runtimeOfflineRaw);
const envOffline = parseBooleanLike(import.meta.env.VITE_OFFLINE_MODE);
// runtime-config.js (production) sets __IS_OFFLINE__=false when a deployed
// API URL exists. On localhost an explicit VITE_OFFLINE_MODE must still win,
// otherwise "offline" local runs silently call the deployed backend instead
// of the browser-local offline store.
const effectiveRuntimeOffline = isLocalhost && runtimeOffline === false && typeof envOffline !== 'undefined'
  ? undefined
  : runtimeOffline;
const autoOfflineWithoutApi = !configuredApiBase && !isLocalhost;
export const API_BASE = configuredApiBase;
export const IS_OFFLINE = Boolean(effectiveRuntimeOffline ?? envOffline ?? autoOfflineWithoutApi);
