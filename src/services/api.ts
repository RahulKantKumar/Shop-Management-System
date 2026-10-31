// Implementation Details: Central HTTP fetch client for API endpoints under /api.
// Resolves the backend base URL dynamically via Electron context bridge when running in desktop mode.

export async function apiRequest<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const baseUrl =
    window.electronAPI?.apiUrl ??
    (window.location.protocol === "file:" ? "http://127.0.0.1:3001" : "");
  const response = await fetch(`${baseUrl}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Invalid response format from /api${path}: expected JSON, received "${contentType}". Check server port configuration.`
    );
  }

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(body.error ?? "REQUEST_FAILED");
  }

  return body as T;
}
