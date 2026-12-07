/**
 * API client for ../server. Same origin: in dev Vite proxies /api + /uploads, in production the server serves this build.
 * Set VITE_API_URL (e.g. https://api.example.com) only if the API lives on a different domain.
 */
import type * as T from './types';

const ORIGIN: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const TOKEN_KEY = 'ca_token';

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

let token: string | null = (() => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } })();
let onUnauthorized: (() => void) | null = null;
export const getToken = () => token;
export function setToken(t: string | null) {
  token = t;
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
}
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn; };

type Opts = { method?: string; body?: unknown; form?: FormData };

async function request<R>(path: string, { method = 'GET', body, form }: Opts = {}): Promise<R> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${ORIGIN}/api${path}`, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError('Cannot reach the server. Is it running?', 0);
  }
  let data: any = null;
  if (res.status !== 204) { try { data = await res.json(); } catch { /* empty */ } }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(data?.message ?? `Request failed (${res.status})`, res.status);
  }
  return data as R;
}
const get = <R,>(p: string) => request<R>(p);
const post = <R,>(p: string, body?: unknown) => request<R>(p, { method: 'POST', body });
const put = <R,>(p: string, body?: unknown) => request<R>(p, { method: 'PUT', body });
const del = (p: string) => request<void>(p, { method: 'DELETE' });
const qs = (o: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
  return s ? `?${s}` : '';
};

/** stored photo paths are "/uploads/x.jpg" – make them absolute when the API is on another origin */
export const imgUrl = (p?: string | null) => (!p ? undefined : p.startsWith('/') ? ORIGIN + p : p);

export async function uploadImage(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new ApiError('Image is too large (max 5 MB)', 400);
  const form = new FormData();
  form.append('photo', file);
  return (await request<{ url: string }>('/uploads/photo', { method: 'POST', form })).url;
}

/* ───────── auth & accounts ───────── */
export const login = (username: string, password: string) =>
  post<{ token: string; user: T.User }>('/auth/login', { username, password });
export const me = () => get<T.User>('/auth/me');
export const changePassword = (currentPassword: string, newPassword: string) => post('/auth/change-password', { currentPassword, newPassword });
export const getAccounts = () => get<T.Account[]>('/users');
export const resetPassword = (refId: string, password: string) => post(`/users/${refId}/password`, { password });

/* ───────── academy ───────── */
export const getBatches = () => get<T.Batch[]>('/batches');
export const addBatch = (name: string) => post<T.Batch[]>('/batches', { name });
export const renameBatch = (current: string, name: string) => put<T.Batch[]>(`/batches/${encodeURIComponent(current)}`, { name });
export const deleteBatch = (name: string) => request<T.Batch[]>(`/batches/${encodeURIComponent(name)}`, { method: 'DELETE' });
export const getStudents = (batch?: string) => get<T.Student[]>(`/students${qs({ batch })}`);
export const getStudent = (id: string) => get<T.Student>(`/students/${id}`);
export const addStudent = (b: Record<string, unknown>) => post<T.Student>('/students', b);
export const updateStudent = (id: string, b: Record<string, unknown>) => put<T.Student>(`/students/${id}`, b);
export const deleteStudent = (id: string) => del(`/students/${id}`);
export const getStudentAttendance = (id: string) => get<T.AttendanceSummary>(`/students/${id}/attendance`);
export const getStudentPerformance = (id: string) => get<T.PerformanceDetail>(`/students/${id}/performance`);
export const addAssessment = (id: string, b: T.AssessmentInput) => post(`/students/${id}/assessments`, b);

export const getStaff = () => get<T.Staff[]>('/staff');
export const getStaffMember = (id: string) => get<T.Staff>(`/staff/${id}`);
export const addStaff = (b: Record<string, unknown>) => post<T.Staff>('/staff', b);
export const updateStaff = (id: string, b: Record<string, unknown>) => put<T.Staff>(`/staff/${id}`, b);
export const deleteStaff = (id: string) => del(`/staff/${id}`);

export const getDayAttendance = (date: string, batch: string) => get<T.DayAttendance>(`/attendance${qs({ date, batch })}`);
export const saveAttendance = (date: string, batch: string, records: { studentId: string; present: boolean }[]) =>
  put('/attendance', { date, batch, records });

export const getMatches = () => get<T.Match[]>('/matches');
export const getMatch = (id: string) => get<T.Match>(`/matches/${id}`);
export const createMatch = (b: unknown) => post<T.Match>('/matches', b);
export const updateMatch = (id: string, b: unknown) => put<T.Match>(`/matches/${id}`, b);
export const cancelMatch = (id: string) => del(`/matches/${id}`);
export const saveResult = (id: string, studentId: string, r: T.MatchResult) => put<T.Match>(`/matches/${id}/results/${studentId}`, r);

export const getAdminDashboard = () => get<T.AdminDashboard>('/dashboard');
export const getStaffDashboard = () => get<T.StaffDashboard>('/dashboard');
export const getActivity = (limit = 100) => get<T.Activity[]>(`/dashboard/activity?limit=${limit}`);
export const getReportSummary = (month?: string) => get<T.ReportSummary>(`/reports/summary${qs({ month })}`);
export const getStudentReport = (id: string, month?: string) => get<T.StudentReport>(`/reports/student/${id}${qs({ month })}`);

/* ───────── website: public ───────── */
export const pub = {
  site: () => get<T.SiteInfo>('/public/site'),
  programs: () => get<T.Program[]>('/public/programs'),
  coaches: () => get<T.Coach[]>('/public/coaches'),
  events: () => get<{ upcoming: T.PublicEvent[]; past: T.PublicEvent[] }>('/public/events'),
  posts: (limit?: number) => get<T.Post[]>(`/public/posts${limit ? `?limit=${limit}` : ''}`),
  post: (slug: string) => get<T.Post>(`/public/posts/${encodeURIComponent(slug)}`),
  testimonials: () => get<T.Testimonial[]>('/public/testimonials'),
  gallery: () => get<T.GalleryItem[]>('/public/gallery'),
  faqs: () => get<T.Faq[]>('/public/faqs'),
  enquire: (b: Record<string, unknown>) => post<{ ok: true }>('/public/enquiries', b),
};

/* ───────── website: admin CMS ───────── */
export type CmsResource = 'programs' | 'posts' | 'testimonials' | 'gallery' | 'faqs';
export const cms = {
  list: <R,>(r: CmsResource) => get<R[]>(`/cms/${r}`),
  create: <R,>(r: CmsResource, b: unknown) => post<R>(`/cms/${r}`, b),
  update: <R,>(r: CmsResource, id: number, b: unknown) => put<R>(`/cms/${r}/${id}`, b),
  remove: (r: CmsResource, id: number) => del(`/cms/${r}/${id}`),
  settings: () => get<T.Settings>('/cms/settings'),
  saveSettings: (b: T.Settings) => put<T.Settings>('/cms/settings', b),
  enquiries: (status?: string) => get<T.Enquiry[]>(`/cms/enquiries${qs({ status })}`),
  updateEnquiry: (id: number, b: { status?: string; notes?: string }) => put<T.Enquiry>(`/cms/enquiries/${id}`, b),
  deleteEnquiry: (id: number) => del(`/cms/enquiries/${id}`),
};
