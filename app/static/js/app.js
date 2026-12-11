import { initializeAuth } from "./auth.js?v=20261211-2";
import { initializeChat } from "./chat.js?v=20261211-2";

let showLoginRequired = () => {};
const chat = initializeChat({ onAuthExpired: () => showLoginRequired() });
showLoginRequired = initializeAuth({
  onAuthenticated: chat.openChat,
  onLogout: chat.reset,
});

chat.restoreLogin();
