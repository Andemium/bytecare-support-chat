import { request, setAccessToken } from "./api.js?v=20261211-2";
import { clearAuthError, setAuthMode, showAuthError, switchToAuth } from "./ui.js?v=20261211-2";

export function initializeAuth({ onAuthenticated, onLogout }) {
  const registerForm = document.getElementById("register-form");
  const loginForm = document.getElementById("login-form");

  document.getElementById("register-tab").addEventListener("click", () => setAuthMode("register"));
  document.getElementById("login-tab").addEventListener("click", () => setAuthMode("login"));

  async function finishAuthentication(data) {
    setAccessToken(data.access_token);
    clearAuthError();
    await onAuthenticated(data.user);
  }

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthError();
    const form = new FormData(registerForm);
    const submit = registerForm.querySelector("button[type=submit]");
    submit.disabled = true;
    submit.querySelector("span").textContent = "Создаём аккаунт...";

    try {
      const data = await request("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: form.get("full_name").trim(),
          email: form.get("email").trim(),
          password: form.get("password"),
        }),
      });
      await finishAuthentication(data);
    } catch (error) {
      showAuthError(error.message);
    } finally {
      submit.disabled = false;
      submit.querySelector("span").textContent = "Создать аккаунт";
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthError();
    const form = new FormData(loginForm);
    const submit = loginForm.querySelector("button[type=submit]");
    submit.disabled = true;
    submit.querySelector("span").textContent = "Выполняем вход...";

    try {
      const data = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email").trim(), password: form.get("password") }),
      });
      await finishAuthentication(data);
    } catch (error) {
      showAuthError(error.message);
    } finally {
      submit.disabled = false;
      submit.querySelector("span").textContent = "Войти в аккаунт";
    }
  });

  document.getElementById("logout-button").addEventListener("click", () => {
    setAccessToken(null);
    onLogout();
    switchToAuth();
  });

  return function showLoginRequired(message = "Сессия авторизации завершилась. Войдите в аккаунт ещё раз.") {
    setAccessToken(null);
    onLogout();
    switchToAuth();
    showAuthError(message);
  };
}
