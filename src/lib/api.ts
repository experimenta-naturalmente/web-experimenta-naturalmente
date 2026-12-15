import { auth } from '@/lib/firebase';

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'https://api.experimentasaochico.com.br'
).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

// Chama a API (Postgres) enviando o ID token do Firebase Auth quando há usuário logado.
export async function apiFetch<T>(
  path: string,
  { method = 'GET', body }: ApiOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  // Num reload, o Firebase ainda está restaurando a sessão e currentUser vem null.
  await auth?.authStateReady();
  const token = await auth?.currentUser?.getIdToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (!res.ok) {
    let message = `Erro ${res.status} ao acessar a API.`;
    try {
      const data = await res.json();
      if (typeof data?.error === 'string') message = data.error;
    } catch {
      // resposta sem JSON
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
