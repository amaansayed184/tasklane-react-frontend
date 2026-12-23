export type Person = { id: number; name: string; email: string };
export type User = Person & { role: 'ADMIN' | 'USER' };
export type Project = {
  id: number;
  name: string;
  description: string;
  tasks_count: number;
  done_count: number;
  overdue_count: number;
};
export type Status = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE' | 'CLOSED';
export type Task = {
  id: number;
  title: string;
  description: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  due_date: string;
  project_id: number;
  assigned_user_id: number;
  status: Status;
  assignee: Pick<Person, 'id' | 'name'>;
  project: Pick<Project, 'id' | 'name'>;
};
export type Login = { user: User; token: string };
export const base = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8019/api').replace(
  /\/$/,
  '',
);
export class ApiError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}
export async function api<T>(path: string, token = '', method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the API. Check your connection and try again.');
  }
  const value = await response.json().catch(() => null);
  if (!value || !('data' in value))
    throw new ApiError(response.status, 'The server returned an unexpected response.');
  if (!response.ok) {
    const issues = Object.values(value.errors || {})
      .flat()
      .join(' ');
    throw new ApiError(response.status, issues || value.message || 'Request failed.');
  }
  return value.data as T;
}
export const today = () => new Date().toISOString().slice(0, 10);
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: date.slice(0, 4) !== today().slice(0, 4) ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
export const statusText: Record<Status, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  DONE: 'Done',
  OVERDUE: 'Overdue',
  CLOSED: 'Closed',
};
export const isActive = (t: Task) => t.status === 'TODO' || t.status === 'IN_PROGRESS';
export const editable = (t: Task) => isActive(t) && t.due_date >= today();
export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please retry.';
}
