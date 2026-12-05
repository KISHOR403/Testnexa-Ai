import { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
export const API_BASE = process.env.API_BASE_URL || 'http://localhost:5000/api/v1';
const CACHE_FILE = path.resolve('.token-cache.json');

export const USER_A = {
  email: 'qa.user.a.testnexa@example.com',
  password: 'TestNexa@QA2026!',
  userId: '3bd95bc0-04a5-4b72-a483-124ddd090fdb',
  suiteId: '0a104725-e84c-4a54-9cf8-231e8d096323',
};

export const USER_B = {
  email: 'qa.user.b.testnexa@example.com',
  password: 'TestNexa@QA2026!',
  userId: '3da2d2b0-ae1f-489b-8997-4fd36200290b',
  suiteId: 'c21e04d4-6998-4430-96c4-64219cb47e7a',
};

function readCache(): Record<string, any> {
  try {
    if (fs.existsSync(CACHE_FILE)) return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
  } catch {}
  return {};
}

function writeCache(cache: Record<string, any>) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache), 'utf-8');
  } catch {}
}

export async function apiLogin(email: string, password: string, skipCache = false) {
  const key = `${email}`;
  if (!skipCache) {
    const cache = readCache();
    if (cache[key]?.token) return cache[key];
  }
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(`API login failed (${res.status}): ${JSON.stringify(data)}`);
  }
  if (!skipCache) {
    const cache = readCache();
    cache[key] = data;
    writeCache(cache);
  }
  return data;
}

export async function injectAuthSession(page: Page, user = USER_A) {
  const data = await apiLogin(user.email, user.password);
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((auth) => {
    localStorage.setItem('testnexa_token', auth.token);
    localStorage.setItem('testnexa_user', JSON.stringify(auth.user));
    if (auth.workspace) {
      localStorage.setItem('testnexa_workspace', JSON.stringify(auth.workspace));
    }
    sessionStorage.setItem('testnexa_app_initialized', 'true');
  }, data);
  return data;
}
