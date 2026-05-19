export type VAlign = "top" | "middle" | "bottom";
export type HAlign = "left" | "center" | "right";

export interface TextLayer {
  id: string;
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  vAlign: VAlign;
  hAlign: HAlign;
  offsetX: number;
  offsetY: number;
  rotation: number;
}

export interface Meme {
  id: string;
  title: string;
  image_url: string;
  base_image_url?: string;
  layers?: TextLayer[];
  top_text?: string;
  bottom_text?: string;
  created_at: string;
}

export interface SaveMemeInput {
  title?: string;
  image: Blob;
  base_image: Blob;
  layers: TextLayer[];
}

export interface AuthUser {
  id: number;
  username: string;
  email: string;
}

export interface AuthState {
  authenticated: boolean;
  user: AuthUser | null;
}

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:8000/api";
const DRAFT_KEY = "memesgen.draft.v1";
const PENDING_PUBLISH_KEY = "memesgen.pendingPublish.v1";

interface PendingPublish {
  title?: string;
  image_data_url: string;
  base_image_data_url: string;
  layers: TextLayer[];
}

function getCookie(name: string) {
  if (typeof document === "undefined") return "";
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
    ?.split("=")[1] ?? "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const method = (init.method || "GET").toUpperCase();

  if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = getCookie("csrftoken");
    if (token) headers.set("X-CSRFToken", decodeURIComponent(token));
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let message = `Erreur API ${response.status}`;
    try {
      const data = await response.json();
      message = data.error || data.detail || JSON.stringify(data);
    } catch {
      message = response.statusText || message;
    }
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/** Converts DRF meme payloads into the stable shape consumed by React views. */
function normalizeMeme(raw: any): Meme {
  const image = raw.image_url || raw.final_image || raw.original_image || "";
  return {
    id: String(raw.id),
    title: raw.title || "Sans titre",
    image_url: image,
    base_image_url: raw.base_image_url || raw.original_image || image,
    layers: Array.isArray(raw.layers) ? raw.layers : [],
    created_at: raw.created_at,
  };
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function dataURLToBlob(dataURL: string): Blob {
  const [meta, body] = dataURL.split(",");
  const mime = meta.match(/data:(.*?);/)?.[1] || "image/png";
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function buildFormData(input: SaveMemeInput) {
  const fd = new FormData();
  fd.append("image", input.image, "meme.png");
  fd.append("base_image", input.base_image, "base.png");
  fd.append("layers", JSON.stringify(input.layers));
  fd.append("title", input.title || "Sans titre");
  return fd;
}

export const api = {
  async ensureCsrf() {
    await request<{ detail: string }>("/auth/csrf/");
  },

  async me(): Promise<AuthState> {
    await this.ensureCsrf();
    return request<AuthState>("/auth/me/");
  },

  async login(username: string, password: string): Promise<AuthState> {
    await this.ensureCsrf();
    return request<AuthState>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  async register(username: string, password: string): Promise<AuthState> {
    await this.ensureCsrf();
    return request<AuthState>("/auth/register/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  async logout(): Promise<AuthState> {
    await this.ensureCsrf();
    return request<AuthState>("/auth/logout/", { method: "POST" });
  },

  async listMemes(): Promise<Meme[]> {
    const data = await request<any>("/memes/");
    const rows = Array.isArray(data) ? data : data.results || [];
    return rows.map(normalizeMeme);
  },

  async getMeme(id: string): Promise<Meme | null> {
    try {
      return normalizeMeme(await request<any>(`/memes/${id}/`));
    } catch (error) {
      if ((error as Error).message.includes("404")) return null;
      throw error;
    }
  },

  async createMeme(input: SaveMemeInput): Promise<Meme> {
    return normalizeMeme(await request<any>("/memes/", {
      method: "POST",
      body: buildFormData(input),
    }));
  },

  async updateMeme(id: string, input: SaveMemeInput): Promise<Meme> {
    return normalizeMeme(await request<any>(`/memes/${id}/`, {
      method: "PATCH",
      body: buildFormData(input),
    }));
  },

  async deleteMeme(id: string): Promise<void> {
    await request<void>(`/memes/${id}/`, { method: "DELETE" });
  },

  async shareMeme(id: string, platform = "email"): Promise<void> {
    await request<void>(`/memes/${id}/share/`, {
      method: "POST",
      body: JSON.stringify({ platform }),
    });
  },

  /** Stores a rendered meme across the auth redirect so login can publish it automatically. */
  async savePendingPublish(input: SaveMemeInput): Promise<void> {
    if (typeof window === "undefined") return;
    const pending: PendingPublish = {
      title: input.title,
      image_data_url: await blobToDataURL(input.image),
      base_image_data_url: await blobToDataURL(input.base_image),
      layers: input.layers,
    };
    sessionStorage.setItem(PENDING_PUBLISH_KEY, JSON.stringify(pending));
  },

  hasPendingPublish(): boolean {
    if (typeof window === "undefined") return false;
    try {
      return Boolean(sessionStorage.getItem(PENDING_PUBLISH_KEY));
    } catch {
      return false;
    }
  },

  /** Rehydrates the pre-login meme and sends it to the authenticated API session. */
  async publishPendingMeme(): Promise<Meme | null> {
    if (typeof window === "undefined") return null;
    const raw = sessionStorage.getItem(PENDING_PUBLISH_KEY);
    if (!raw) return null;
    const pending = JSON.parse(raw) as PendingPublish;
    const meme = await this.createMeme({
      title: pending.title,
      image: dataURLToBlob(pending.image_data_url),
      base_image: dataURLToBlob(pending.base_image_data_url),
      layers: pending.layers,
    });
    sessionStorage.removeItem(PENDING_PUBLISH_KEY);
    return meme;
  },

  clearPendingPublish() {
    if (typeof window === "undefined") return;
    sessionStorage.removeItem(PENDING_PUBLISH_KEY);
  },

  saveDraft(draft: unknown) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Drafts are a convenience only.
    }
  },

  readDraft<T = unknown>(): T | null {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as T | null;
    } catch {
      return null;
    }
  },

  clearDraft() {
    localStorage.removeItem(DRAFT_KEY);
  },
};
