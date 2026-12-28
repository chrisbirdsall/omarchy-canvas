import type {
  BulkOperationResult,
  CanvasProfileView,
  OmarchyTheme,
  RawApiResponse,
} from "../types/canvas";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && typeof window.__TAURI_INTERNALS__ !== "undefined";
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

export async function getSystemOmarchyTheme(): Promise<OmarchyTheme | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await tauriInvoke<OmarchyTheme | null>("get_omarchy_theme");
  } catch {
    return null;
  }
}

export async function subscribeOmarchyTheme(
  onChange: (theme: OmarchyTheme) => void
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  try {
    const { listen } = await import("@tauri-apps/api/event");
    const unlisten = await listen<OmarchyTheme>("omarchy-theme-changed", (event) => {
      if (event.payload) onChange(event.payload);
    });
    return unlisten;
  } catch {
    return () => {};
  }
}

export async function listProfilesNative(): Promise<CanvasProfileView[]> {
  if (!isTauriRuntime()) {
    const raw = localStorage.getItem("omarchy_canvas_browser_profiles");
    return raw ? (JSON.parse(raw) as CanvasProfileView[]) : [];
  }
  return tauriInvoke<CanvasProfileView[]>("list_canvas_profiles");
}

export async function testConnectionNative(baseUrl: string, token: string): Promise<Record<string, unknown>> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Direct Canvas API calls require the native Tauri desktop runtime (browsers block cross-origin Canvas API calls). Use Demo Mode in browser preview or launch the native Tauri app."
    );
  }
  return tauriInvoke<Record<string, unknown>>("test_canvas_connection", { baseUrl, token });
}

export async function saveProfileNative(params: {
  id?: string | null;
  name: string;
  baseUrl: string;
  token: string;
}): Promise<CanvasProfileView> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Saving live Canvas PAT profiles requires the native Tauri desktop runtime so credentials stay stored locally with 0600 permissions."
    );
  }
  return tauriInvoke<CanvasProfileView>("save_canvas_profile", {
    id: params.id ?? null,
    name: params.name,
    baseUrl: params.baseUrl,
    token: params.token,
  });
}

export async function deleteProfileNative(profileId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await tauriInvoke<void>("delete_canvas_profile", { profileId });
}

export async function canvasRequestNative(params: {
  profileId: string;
  method: string;
  path: string;
  query?: [string, string][];
  body?: unknown;
  paginate?: boolean;
  maxPages?: number;
}): Promise<RawApiResponse> {
  return tauriInvoke<RawApiResponse>("canvas_api_request", {
    profileId: params.profileId,
    method: params.method,
    path: params.path,
    query: params.query ?? null,
    body: params.body ?? null,
    paginate: params.paginate ?? false,
    maxPages: params.maxPages ?? 25,
  });
}

export async function canvasGraphqlNative(params: {
  profileId: string;
  query: string;
  variables?: unknown;
}): Promise<RawApiResponse> {
  return tauriInvoke<RawApiResponse>("canvas_graphql_request", {
    profileId: params.profileId,
    query: params.query,
    variables: params.variables ?? null,
  });
}

export async function canvasUploadFileNative(params: {
  profileId: string;
  courseId: number;
  fileName: string;
  contentType: string;
  bytes: number[];
  parentFolderPath?: string | null;
}): Promise<Record<string, unknown>> {
  return tauriInvoke<Record<string, unknown>>("canvas_upload_file", {
    profileId: params.profileId,
    courseId: params.courseId,
    fileName: params.fileName,
    contentType: params.contentType,
    bytes: params.bytes,
    parentFolderPath: params.parentFolderPath ?? null,
  });
}

export async function canvasBulkShiftDatesNative(params: {
  profileId: string;
  courseId: number;
  items: { kind: string; id: number; due_at?: string | null; unlock_at?: string | null; lock_at?: string | null }[];
  shiftDays: number;
}): Promise<BulkOperationResult> {
  return tauriInvoke<BulkOperationResult>("canvas_bulk_shift_dates", {
    profileId: params.profileId,
    courseId: params.courseId,
    items: params.items,
    shiftDays: params.shiftDays,
  });
}

export async function canvasBulkPublishNative(params: {
  profileId: string;
  courseId: number;
  items: { kind: string; id: string; published: boolean }[];
}): Promise<BulkOperationResult> {
  return tauriInvoke<BulkOperationResult>("canvas_bulk_publish", {
    profileId: params.profileId,
    courseId: params.courseId,
    items: params.items,
  });
}
