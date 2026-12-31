export interface ApiFetchOptions extends RequestInit {
  requireAuth?: boolean;
}

export async function apiFetch(
  input: string,
  options: ApiFetchOptions = {},
): Promise<Response> {
  const { requireAuth: _requireAuth = false, headers, ...rest } = options;
  return fetch(input, {
    ...rest,
    headers: new Headers(headers),
  });
}
