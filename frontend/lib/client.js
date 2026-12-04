// Browser-side API helpers.
// Requests go straight to the API server (NEXT_PUBLIC_API_URL; it allows this shop's address).
// The shop's own /api proxy is only a fallback: on some hosts (Hostinger) that proxy now and then
// hands back the reply with an EMPTY body — logins then failed with "reading 'token'".
import { API_BASE } from './format';

const BASES = API_BASE ? [API_BASE, ''] : [''];

/** fetch(`/api${path}`) — direct to the API first, the shop's proxy only if the direct request can't be made */
export async function apiFetch(path, init) {
  let lastError;
  for (const base of BASES) {
    try {
      return await fetch(`${base}/api${path}`, init);
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      lastError = e;
    }
  }
  throw lastError;
}

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem('token'));

export function getUser() {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; }
}

export function saveAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  window.dispatchEvent(new Event('auth-change'));
}

export function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.dispatchEvent(new Event('auth-change'));
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await apiFetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && token) logout();
    const err = new Error((data && data.message) || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/** Upload a File to the backend; returns the stored path (/uploads/...) */
export async function upload(file) {
  const res = await apiFetch('/admin/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getToken()}`,
      'Content-Type': file.type || 'application/octet-stream',
      'X-Filename': encodeURIComponent(file.name || 'file'),
    },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Upload failed');
  return data.url;
}

export function downloadCSV(filename, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Download a file from an authenticated admin endpoint (e.g. a backup or a CSV export) */
export async function downloadFile(path, filename) {
  const res = await apiFetch(path, { headers: { Authorization: `Bearer ${getToken()}` }, cache: 'no-store' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
