import type { DashboardData, Exam, FavoriteCollection, StudyDocument, Subject, Unit, User } from './types';

const TOKEN_KEY = 'studyvault_token';

export const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? 'https://study-vault-server.vercel.app/api'
    : '/api');

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function getDocumentFileUrl(docId: string, opts: { download?: boolean; view?: boolean } = {}): string {
  const token = getToken() || '';
  const params = new URLSearchParams({ token });
  if (opts.download) params.set('download', '1');
  if (opts.view) params.set('view', '1');
  return `${API_BASE}/documents/${docId}/file?${params.toString()}`;
}

export function uploadDocumentsWithProgress(
  formData: FormData,
  onProgress: (pct: number) => void
): Promise<{ documents: StudyDocument[] }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/documents/upload`);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || 'Upload failed'));
        }
      } catch {
        reject(new Error('Upload failed'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(formData);
  });
}

export const api = {
  auth: {
    register: (body: {
      email: string;
      password: string;
      fullName: string;
      collegeName: string;
      courseBranch: string;
      currentSemester: number;
      seedStarter: boolean;
    }) => request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login: (body: { fullName: string; password: string }) =>
      request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    google: (body: { email: string; fullName?: string; avatarUrl?: string }) =>
      request<{ token: string; user: User }>('/auth/google', { method: 'POST', body: JSON.stringify(body) }),
    demo: () => request<{ token: string; user: User }>('/auth/demo', { method: 'POST' }),
    me: () => request<{ user: User }>('/auth/me'),
    updateProfile: (body: Partial<User>) =>
      request<{ user: User }>('/auth/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  },
  dashboard: {
    get: () => request<DashboardData>('/dashboard'),
    createExam: (body: { subjectId?: string | null; subjectName?: string; title: string; examDate: string; examType: string }) =>
      request<{ exam: Exam }>('/dashboard/exams', { method: 'POST', body: JSON.stringify(body) }),
    deleteExam: (id: string) => request<{ success: boolean }>(`/dashboard/exams/${id}`, { method: 'DELETE' }),
  },
  subjects: {
    list: () => request<{ subjects: Subject[] }>('/subjects'),
    get: (id: string) => request<{ subject: Subject }>(`/subjects/${id}`),
    create: (body: {
      name: string;
      code: string;
      semester: number;
      color: string;
      description: string;
      units?: Array<{ unitNumber: number; title: string }>;
    }) => request<{ subject: Subject }>('/subjects', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Subject>) =>
      request<{ subject: Subject }>(`/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) => request<{ success: boolean }>(`/subjects/${id}`, { method: 'DELETE' }),
    addUnit: (subjectId: string, body: { unitNumber?: number; title: string }) =>
      request<{ unit: Unit }>(`/subjects/${subjectId}/units`, { method: 'POST', body: JSON.stringify(body) }),
    updateUnit: (subjectId: string, unitId: string, body: Partial<Unit>) =>
      request<{ unit: Unit }>(`/subjects/${subjectId}/units/${unitId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    deleteUnit: (subjectId: string, unitId: string) =>
      request<{ success: boolean }>(`/subjects/${subjectId}/units/${unitId}`, { method: 'DELETE' }),
  },
  documents: {
    list: (params: Record<string, string | undefined> = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') qs.set(k, v);
      });
      const str = qs.toString();
      return request<{ documents: StudyDocument[] }>(`/documents${str ? `?${str}` : ''}`);
    },
    update: (id: string, body: Partial<StudyDocument>) =>
      request<{ document: StudyDocument }>(`/documents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) => request<{ success: boolean }>(`/documents/${id}`, { method: 'DELETE' }),
  },
  collections: {
    list: () => request<{ collections: FavoriteCollection[] }>('/collections'),
    create: (body: { name: string; color: string }) =>
      request<{ collection: FavoriteCollection }>('/collections', { method: 'POST', body: JSON.stringify(body) }),
    delete: (id: string) => request<{ success: boolean }>(`/collections/${id}`, { method: 'DELETE' }),
    toggleDocument: (collectionId: string, documentId: string) =>
      request<{ added: boolean }>(`/collections/${collectionId}/documents`, {
        method: 'POST',
        body: JSON.stringify({ documentId }),
      }),
  },
};
