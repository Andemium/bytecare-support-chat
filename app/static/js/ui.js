const authScreen = document.getElementById("auth-screen");
const chatScreen = document.getElementById("chat-screen");
const authError = document.getElementById("auth-error");
const messagesNode = document.getElementById("messages");
const chatHistoryNode = document.getElementById("chat-history-list");

export function showAuthError(message) {
  authError.textContent = message;
  authError.classList.add("visible");
}

export function clearAuthError() {
  authError.textContent = "";
  authError.classList.remove("visible");
}

export function setAuthMode(mode) {
  const isRegister = mode === "register";
  const registerForm = document.getElementById("register-form");
  const loginForm = document.getElementById("login-form");
  const registerTab = document.getElementById("register-tab");
  const loginTab = document.getElementById("login-tab");

  registerForm.classList.toggle("hidden", !isRegister);
  loginForm.classList.toggle("hidden", isRegister);
  registerTab.classList.toggle("active", isRegister);
  loginTab.classList.toggle("active", !isRegister);
  registerTab.setAttribute("aria-selected", String(isRegister));
  loginTab.setAttribute("aria-selected", String(!isRegister));
  document.getElementById("auth-title").textContent = isRegister ? "Создайте аккаунт" : "С возвращением!";
  document.getElementById("auth-subtitle").textContent = isRegister
    ? "Зарегистрируйтесь, чтобы начать общение с поддержкой."
    : "Войдите, чтобы продолжить диалог с поддержкой.";
  clearAuthError();
}

export function switchToChat() {
  authScreen.classList.add("hidden");
  chatScreen.classList.remove("hidden");
}

export function switchToAuth() {
  chatScreen.classList.add("hidden");
  authScreen.classList.remove("hidden");
  setAuthMode("register");
}

export function updateUserDetails(user) {
  const name = user.full_name || "Пользователь";
  document.getElementById("sidebar-user-name").textContent = name;
  document.getElementById("sidebar-user-email").textContent = user.email || "";
  document.getElementById("user-avatar").textContent = name.trim().charAt(0).toUpperCase() || "U";
}

export function renderSessionList(sessions, currentSessionId) {
  chatHistoryNode.innerHTML = "";
  if (!sessions.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Сохранённых диалогов пока нет";
    chatHistoryNode.appendChild(empty);
    return;
  }

  sessions.forEach((session) => {
    const row = document.createElement("div");
    row.className = "history-item-row";

    const button = document.createElement("button");
    button.type = "button";
    button.className = `history-item${String(session.id) === String(currentSessionId) ? " active" : ""}`;
    button.dataset.sessionId = session.id;

    const title = document.createElement("strong");
    title.textContent = session.title || `Диалог №${session.id}`;
    const date = document.createElement("small");
    date.textContent = new Date(session.created_at).toLocaleString("ru-RU", {
      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    });
    button.append(title, date);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "history-delete-button";
    removeButton.dataset.deleteSessionId = session.id;
    removeButton.title = "Удалить диалог";
    removeButton.setAttribute("aria-label", `Удалить диалог ${title.textContent}`);
    removeButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m18.5 7-.9 13h-11L5.5 7"/><path d="M10 11v5M14 11v5"/></svg>';

    row.append(button, removeButton);
    chatHistoryNode.appendChild(row);
  });
}

export function showWelcome() {
  messagesNode.innerHTML = `
    <div class="welcome-block">
      <div class="welcome-spark">✳</div>
      <p class="welcome-kicker">РАДЫ ВАС ВИДЕТЬ</p>
      <h1>Чем можем<br><span>помочь сегодня?</span></h1>
      <p class="welcome-description">Я виртуальный помощник ByteCare. Расскажите, что вас интересует, и я постараюсь помочь.</p>
      <div class="suggestion-grid">
        <button class="suggestion-card" data-prompt="Как узнать сроки доставки?" type="button"><span class="suggestion-icon">↗</span><span><strong>Где мой заказ?</strong><small>Сроки и условия доставки</small></span><b>→</b></button>
        <button class="suggestion-card" data-prompt="Как оформить возврат товара?" type="button"><span class="suggestion-icon">↶</span><span><strong>Хочу оформить возврат</strong><small>Обмен и возврат товаров</small></span><b>→</b></button>
        <button class="suggestion-card" data-prompt="Как работает гарантия?" type="button"><span class="suggestion-icon">◇</span><span><strong>Вопрос по гарантии</strong><small>Ремонт и обслуживание</small></span><b>→</b></button>
        <button class="suggestion-card" data-prompt="Помоги выбрать ноутбук" type="button"><span class="suggestion-icon">⌘</span><span><strong>Помощь с выбором</strong><small>Подберём технику под задачи</small></span><b>→</b></button>
      </div>
    </div>`;
}

export function appendMessage(message, currentUser) {
  const row = document.createElement("div");
  row.className = `message-row ${message.sender === "user" ? "user" : "bot"}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = message.sender === "user" ? (currentUser?.full_name?.[0] || "Я").toUpperCase() : "✳";

  const content = document.createElement("div");
  content.className = "message-content";
  const meta = document.createElement("div");
  meta.className = "message-meta";
  const time = message.created_at ? new Date(message.created_at) : new Date();
  meta.textContent = `${message.sender === "user" ? "Вы" : "ByteCare"} · ${time.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}`;

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = message.text;
  content.append(meta, bubble);
  row.append(avatar, content);
  messagesNode.appendChild(row);
}

export function renderHistory(messages, currentUser) {
  messagesNode.innerHTML = "";
  if (!messages.length) {
    showWelcome();
    return;
  }
  messages.forEach((message) => appendMessage(message, currentUser));
  scrollToBottom();
}

export function scrollToBottom() {
  messagesNode.scrollTop = messagesNode.scrollHeight;
}

export function showChatError(message) {
  const node = document.createElement("div");
  node.className = "message-row bot";
  const content = document.createElement("div");
  content.className = "message-content";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = message;
  content.appendChild(bubble);
  node.appendChild(content);
  messagesNode.appendChild(node);
}

export function showTyping() {
  const row = document.createElement("div");
  row.id = "typing-row";
  row.className = "message-row bot";
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = "✳";
  const content = document.createElement("div");
  content.className = "message-content";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.innerHTML = '<span class="typing-indicator"><span></span><span></span><span></span></span>';
  content.appendChild(bubble);
  row.append(avatar, content);
  messagesNode.appendChild(row);
  scrollToBottom();
}

export function removeTyping() {
  document.getElementById("typing-row")?.remove();
}
