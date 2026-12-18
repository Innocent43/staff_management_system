
import { usePlatformAdminAuthStore } from "@/store/platform-admin-auth-store";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export class PlatformAdminApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

type RefreshResponse = {
  access_token: string;
};

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();

    if (typeof data.detail === "string") return data.detail;

    if (Array.isArray(data.detail)) {
      return data.detail.map((item: { msg: string }) => item.msg).join(", ");
    }
  } catch {
    // Response had no JSON body.
  }

  return "Something went wrong. Please try again.";
}

let refreshPromise: Promise<string> | null = null;

export async function refreshPlatformAdminToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/platform-admin/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (!response.ok) {
          throw new PlatformAdminApiError(
            await readErrorMessage(response),
            response.status,
          );
        }

        const data = (await response.json()) as RefreshResponse;

        if (!data.access_token) {
          throw new PlatformAdminApiError("Invalid refresh response.", 500);
        }

        usePlatformAdminAuthStore.getState().setToken(data.access_token);

        return data.access_token;
      } catch (error) {
        if (
          error instanceof PlatformAdminApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          usePlatformAdminAuthStore.getState().logout();
        }

        throw error;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

async function sendRequest(
  path: string,
  options: RequestOptions,
  token: string | null,
): Promise<Response> {
  const { method = "GET", body } = options;

  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new PlatformAdminApiError(
      "Cannot reach the server. Check your connection.",
      0,
    );
  }
}

export async function platformAdminApi<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let token = usePlatformAdminAuthStore.getState().token;

  let response = await sendRequest(path, options, token);

  const excludedPaths = [
    "/platform-admin/auth/login",
    "/platform-admin/auth/refresh",
    "/platform-admin/auth/logout",
  ];

  if (
    response.status === 401 &&
    token !== null &&
    !excludedPaths.includes(path)
  ) {
    token = await refreshPlatformAdminToken();
    response = await sendRequest(path, options, token);
  }

  if (!response.ok) {
    if (response.status === 401) {
      usePlatformAdminAuthStore.getState().logout();
    }

    throw new PlatformAdminApiError(
      await readErrorMessage(response),
      response.status,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
