import { getAccessToken, request, setAccessToken } from "./api.js?v=20261211-2";
import {
  appendMessage,
  removeTyping,
  renderHistory,
  renderSessionList,
  scrollToBottom,
  showChatError,
  showTyping,
  showWelcome,
  switchToChat,
  updateUserDetails,
} from "./ui.js?v=20261211-2";

const messagesNode = document.getElementById("messages");
const messageInput = document.getElementById("message-input");
const messageForm = document.getElementById("message-form");
const sendButton = document.getElementById("send-button");
const chatHistoryNode = document.getElementById("chat-history-list");
const clearChatButton = document.getElementById("clear-chat-button");
const deleteChatButton = document.getElementById("delete-chat-button");

export function initializeChat({ onAuthExpired }) {
  let currentSessionId = null;
  let currentUser = null;

  function sessionStorageKey() {
    return `bytecare_session_id_${currentUser.id}`;
  }

  function handleError(error) {
    if (error.status === 401) {
      onAuthExpired();
    } else {
      showChatError(error.message);
    }
  }

  async function refreshSessionList() {
    const sessions = await request("/chat/sessions", {}, true);
    renderSessionList(sessions, currentSessionId);
    return sessions;
  }

  async function openSession(sessionId) {
    try {
      const history = await request(`/chat/history/${sessionId}`, {}, true);
      currentSessionId = String(sessionId);
      localStorage.setItem(sessionStorageKey(), currentSessionId);
      renderHistory(history.messages, currentUser);
      await refreshSessionList();
    } catch (error) {
      handleError(error);
    }
  }

  async function createNewChat() {
    try {
      const session = await request("/chat/session", {
        method: "POST",
        body: JSON.stringify({}),
      }, true);
      currentSessionId = String(session.id);
      localStorage.setItem(sessionStorageKey(), currentSessionId);
      showWelcome();
      await refreshSessionList();
    } catch (error) {
      handleError(error);
    }
  }

  async function loadOrCreateSession() {
    try {
      const sessions = await request("/chat/sessions", {}, true);
      renderSessionList(sessions, currentSessionId);

      const savedSessionId = localStorage.getItem(sessionStorageKey())
        || localStorage.getItem("bytecare_session_id");
      const savedSession = sessions.find((item) => String(item.id) === savedSessionId);
      if (savedSession) {
        localStorage.setItem(sessionStorageKey(), String(savedSession.id));
      }
      localStorage.removeItem("bytecare_session_id");
      const sessionToOpen = savedSession || sessions[0];

      if (sessionToOpen) {
        await openSession(sessionToOpen.id);
      } else {
        await createNewChat();
      }
    } catch (error) {
      handleError(error);
    }
  }

  async function openChat(user) {
    currentUser = user;
    switchToChat();
    updateUserDetails(currentUser);
    await loadOrCreateSession();
  }

  async function clearCurrentChat() {
    if (!currentSessionId || sendButton.disabled) return;
    if (!window.confirm("Удалить все сообщения из этого диалога? Сам диалог останется в истории.")) return;

    clearChatButton.disabled = true;
    try {
      await request(`/chat/session/${currentSessionId}/messages`, { method: "DELETE" }, true);
      messageInput.value = "";
      messageInput.style.height = "auto";
      showWelcome();
      await refreshSessionList();
    } catch (error) {
      handleError(error);
    } finally {
      clearChatButton.disabled = false;
    }
  }

  async function deleteSession(sessionId) {
    if (!sessionId || (String(sessionId) === String(currentSessionId) && sendButton.disabled)) return;
    if (!window.confirm("Удалить этот диалог и всю историю сообщений? Это действие нельзя отменить.")) return;

    deleteChatButton.disabled = true;
    try {
      await request(`/chat/session/${sessionId}`, { method: "DELETE" }, true);
      if (String(sessionId) === String(currentSessionId)) {
        currentSessionId = null;
        localStorage.removeItem(sessionStorageKey());
        const sessions = await refreshSessionList();
        if (sessions.length) {
          await openSession(sessions[0].id);
        } else {
          await createNewChat();
        }
      } else {
        await refreshSessionList();
      }
    } catch (error) {
      handleError(error);
    } finally {
      deleteChatButton.disabled = false;
    }
  }

  messageForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = messageInput.value.trim();
    if (!text || !currentSessionId || sendButton.disabled) return;

    const messageSessionId = currentSessionId;
    messageInput.value = "";
    messageInput.style.height = "auto";
    sendButton.disabled = true;
    const welcome = messagesNode.querySelector(".welcome-block");
    if (welcome) messagesNode.innerHTML = "";
    showTyping();

    try {
      const pair = await request("/chat/message", {
        method: "POST",
        body: JSON.stringify({ session_id: Number(messageSessionId), text }),
      }, true);
      removeTyping();
      if (String(currentSessionId) === String(messageSessionId)) {
        appendMessage(pair.user_message, currentUser);
        appendMessage(pair.bot_message, currentUser);
        scrollToBottom();
      }
      await refreshSessionList();
    } catch (error) {
      removeTyping();
      handleError(error);
    } finally {
      sendButton.disabled = false;
      messageInput.focus();
    }
  });

  messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";
    messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
  });

  messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      messageForm.requestSubmit();
    }
  });

  document.getElementById("new-chat-button").addEventListener("click", createNewChat);
  clearChatButton.addEventListener("click", clearCurrentChat);
  deleteChatButton.addEventListener("click", () => deleteSession(currentSessionId));

  chatHistoryNode.addEventListener("click", async (event) => {
    const deleteButton = event.target.closest("[data-delete-session-id]");
    if (deleteButton) {
      event.preventDefault();
      event.stopPropagation();
      await deleteSession(deleteButton.dataset.deleteSessionId);
      return;
    }

    const button = event.target.closest("[data-session-id]");
    if (button && !sendButton.disabled) {
      await openSession(button.dataset.sessionId);
    }
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-prompt]");
    if (!button) return;
    messageInput.value = button.dataset.prompt;
    messageInput.focus();
    messageInput.style.height = "auto";
    messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
  });

  return {
    openChat,
    reset() {
      currentSessionId = null;
      currentUser = null;
    },
    async restoreLogin() {
      if (!getAccessToken()) return;
      try {
        currentUser = await request("/auth/me", {}, true);
        await openChat(currentUser);
      } catch (_error) {
        setAccessToken(null);
        currentSessionId = null;
      }
    },
  };
}
