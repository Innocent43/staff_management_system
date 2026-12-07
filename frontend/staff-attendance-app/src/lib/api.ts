
import { useAuthStore } from "@/store/auth-store";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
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
    // The response had no JSON body.
  }

  return "Something went wrong. Please try again.";
}

// Shared refresh request for all simultaneous 401 responses.
let refreshPromise: Promise<string> | null = null;

export async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (!response.ok) {
          throw new ApiError(
            await readErrorMessage(response),
            response.status,
          );
        }

        const data = (await response.json()) as RefreshResponse;

        if (!data.access_token) {
          throw new ApiError("Invalid refresh response.", 500);
        }

        useAuthStore.getState().setToken(data.access_token);

        return data.access_token;
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          useAuthStore.getState().logout();
        }

        throw error;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

// Sends one HTTP request using the supplied access token.
async function sendRequest(
  path: string,
  options: RequestOptions,
  token: string | null,
): Promise<Response> {
  const { method = "GET", body } = options;

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body && !isFormData
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: isFormData
        ? body
        : body
          ? JSON.stringify(body)
          : undefined,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the server. Check your connection.",
      0,
    );
  }
}

// Handles authentication, token renewal and request retries.
async function request(
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  let token = useAuthStore.getState().token;

  let response = await sendRequest(path, options, token);

  const excludedPaths = [
    "/auth/login",
    "/auth/register",
    "/auth/accept-invite",
    "/auth/refresh",
    "/auth/logout",
  ];

  const canRefresh =
    response.status === 401 &&
    token !== null &&
    !excludedPaths.includes(path);

  let retriedAfterRefresh = false;

  if (canRefresh) {
    token = await refreshAccessToken();

    retriedAfterRefresh = true;

    response = await sendRequest(path, options, token);
  }

  if (!response.ok) {
    if (response.status === 401 && (token !== null || retriedAfterRefresh)) {
      useAuthStore.getState().logout();
    }

    throw new ApiError(
      await readErrorMessage(response),
      response.status,
    );
  }

  return response;
}

export async function api<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await request(path, options);

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const response = await request(path);
  return response.blob();
}





