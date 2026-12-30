import { getIdToken } from './firebase.ts';

export interface ApiFetchOptions extends RequestInit {
  requireAuth?: boolean;
}

export async function apiFetch(
  input: string,
  options: ApiFetchOptions = {},
): Promise<Response> {
  const { requireAuth = false, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (requireAuth) {
    const token = await getIdToken();
    if (!token) {
      throw new Error('Authentication required');
    }
    mergedHeaders.set('Authorization', `Bearer ${token}`);
  }

  return fetch(input, {
    ...rest,
    headers: mergedHeaders,
  });
}
