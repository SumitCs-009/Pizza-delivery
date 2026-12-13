import { useEffect, useRef } from 'react';

export const getToken = () => localStorage.getItem('token');

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

// Calls fn immediately and then every `ms` milliseconds (used for live order status).
export function usePolling(fn, ms) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const run = () => Promise.resolve(ref.current()).catch(() => {});
    run();
    const t = setInterval(run, ms);
    return () => clearInterval(t);
  }, [ms]);
}

export const money = (n) => '₹' + Number(n).toLocaleString('en-IN');
