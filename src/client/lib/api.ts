export class ApiError extends Error {
  status: number;
  issues?: unknown[];
  constructor(message: string, status: number, issues?: unknown[]) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers = new Headers(options.headers);
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    const errObj = (data ?? {}) as { error?: string; issues?: unknown[] };
    throw new ApiError(errObj.error || `Request failed (${res.status})`, res.status, errObj.issues);
  }

  return data as T;
}
