let accessToken = localStorage.getItem("bytecare_token");

export function setAccessToken(token) {
  accessToken = token;
  if (token) {
    localStorage.setItem("bytecare_token", token);
  } else {
    localStorage.removeItem("bytecare_token");
  }
}

export function getAccessToken() {
  return accessToken;
}

function readableError(payload) {
  if (typeof payload?.detail === "string") return payload.detail;
  if (Array.isArray(payload?.detail)) {
    return payload.detail.map((item) => item.msg || "Проверьте введённые данные").join(". ");
  }
  return "Не удалось выполнить запрос. Попробуйте ещё раз.";
}

export async function request(url, options = {}, withAuth = false) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (withAuth && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(url, { ...options, headers });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(readableError(data));
    error.status = response.status;
    throw error;
  }

  return data;
}
