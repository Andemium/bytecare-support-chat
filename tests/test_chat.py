import pytest
from httpx import AsyncClient


async def register_and_get_token(client: AsyncClient, email: str = "student@example.com") -> str:
    response = await client.post(
        "/auth/register",
        json={"full_name": "Тестовый Пользователь", "email": email, "password": "StrongPass123"},
    )
    assert response.status_code == 201
    return response.json()["access_token"]


@pytest.mark.asyncio
async def test_create_chat_session(client: AsyncClient) -> None:
    token = await register_and_get_token(client)
    response = await client.post(
        "/chat/session", headers={"Authorization": f"Bearer {token}"}, json={}
    )
    assert response.status_code == 201
    assert response.json()["id"] > 0
    assert response.json()["title"] == "Диалог с поддержкой"


@pytest.mark.asyncio
async def test_message_saves_user_and_bot_messages(client: AsyncClient) -> None:
    token = await register_and_get_token(client)
    headers = {"Authorization": f"Bearer {token}"}
    session_response = await client.post("/chat/session", headers=headers, json={})
    session_id = session_response.json()["id"]

    response = await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "Какие сроки доставки?"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["user_message"]["sender"] == "user"
    assert body["user_message"]["text"] == "Какие сроки доставки?"
    assert body["bot_message"]["sender"] == "bot"
    assert "достав" in body["bot_message"]["text"].lower()

    history_response = await client.get(f"/chat/history/{session_id}", headers=headers)
    assert history_response.status_code == 200
    assert len(history_response.json()["messages"]) == 2


@pytest.mark.asyncio
async def test_get_chat_history(client: AsyncClient) -> None:
    token = await register_and_get_token(client)
    headers = {"Authorization": f"Bearer {token}"}
    session_id = (await client.post("/chat/session", headers=headers, json={})).json()["id"]
    await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "Как работает гарантия?"},
    )

    response = await client.get(f"/chat/history/{session_id}", headers=headers)
    assert response.status_code == 200
    messages = response.json()["messages"]
    assert len(messages) == 2
    assert messages[0]["sender"] == "user"
    assert messages[1]["sender"] == "bot"


@pytest.mark.asyncio
async def test_user_cannot_read_another_users_session(client: AsyncClient) -> None:
    token_a = await register_and_get_token(client, "a@example.com")
    token_b = await register_and_get_token(client, "b@example.com")
    session_id = (
        await client.post(
            "/chat/session", headers={"Authorization": f"Bearer {token_a}"}, json={}
        )
    ).json()["id"]

    response = await client.get(
        f"/chat/history/{session_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_login_returns_a_valid_token(client: AsyncClient) -> None:
    await register_and_get_token(client, "login@example.com")
    response = await client.post(
        "/auth/login",
        json={"email": "login@example.com", "password": "StrongPass123"},
    )
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]


@pytest.mark.asyncio
async def test_empty_message_is_rejected(client: AsyncClient) -> None:
    token = await register_and_get_token(client)
    headers = {"Authorization": f"Bearer {token}"}
    session_id = (await client.post("/chat/session", headers=headers, json={})).json()["id"]
    response = await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "   "},
    )
    assert response.status_code == 422

@pytest.mark.asyncio
async def test_user_sees_only_own_chat_sessions(client: AsyncClient) -> None:
    token_a = await register_and_get_token(client, "sessions_a@example.com")
    token_b = await register_and_get_token(client, "sessions_b@example.com")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    first = await client.post("/chat/session", headers=headers_a, json={})
    second = await client.post("/chat/session", headers=headers_a, json={})
    await client.post("/chat/session", headers=headers_b, json={})

    response = await client.get("/chat/sessions", headers=headers_a)
    assert response.status_code == 200
    session_ids = [item["id"] for item in response.json()]
    assert set(session_ids) == {first.json()["id"], second.json()["id"]}


@pytest.mark.asyncio
async def test_clear_chat_removes_messages_and_resets_title(client: AsyncClient) -> None:
    token = await register_and_get_token(client, "clear_chat@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    session_id = (await client.post("/chat/session", headers=headers, json={})).json()["id"]
    await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "Как работает гарантия?"},
    )

    response = await client.delete(f"/chat/session/{session_id}/messages", headers=headers)

    assert response.status_code == 204
    history = await client.get(f"/chat/history/{session_id}", headers=headers)
    sessions = await client.get("/chat/sessions", headers=headers)
    assert history.status_code == 200
    assert history.json()["messages"] == []
    assert sessions.json()[0]["title"] == "Диалог с поддержкой"


@pytest.mark.asyncio
async def test_user_cannot_clear_another_users_chat(client: AsyncClient) -> None:
    token_a = await register_and_get_token(client, "clear_owner@example.com")
    token_b = await register_and_get_token(client, "clear_other@example.com")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}
    session_id = (await client.post("/chat/session", headers=headers_a, json={})).json()["id"]
    await client.post(
        "/chat/message",
        headers=headers_a,
        json={"session_id": session_id, "text": "Как работает гарантия?"},
    )

    response = await client.delete(
        f"/chat/session/{session_id}/messages", headers=headers_b
    )

    assert response.status_code == 404
    history = await client.get(f"/chat/history/{session_id}", headers=headers_a)
    assert len(history.json()["messages"]) == 2


@pytest.mark.asyncio
async def test_delete_chat_session_removes_session_and_messages(client: AsyncClient) -> None:
    token = await register_and_get_token(client, "delete_chat@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    session_id = (await client.post("/chat/session", headers=headers, json={})).json()["id"]
    await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "Как узнать сроки доставки?"},
    )

    response = await client.delete(f"/chat/session/{session_id}", headers=headers)

    assert response.status_code == 204
    history = await client.get(f"/chat/history/{session_id}", headers=headers)
    sessions = await client.get("/chat/sessions", headers=headers)
    assert history.status_code == 404
    assert all(item["id"] != session_id for item in sessions.json())


@pytest.mark.asyncio
async def test_user_cannot_delete_another_users_chat(client: AsyncClient) -> None:
    token_a = await register_and_get_token(client, "delete_owner@example.com")
    token_b = await register_and_get_token(client, "delete_other@example.com")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}
    session_id = (await client.post("/chat/session", headers=headers_a, json={})).json()["id"]

    response = await client.delete(f"/chat/session/{session_id}", headers=headers_b)

    assert response.status_code == 404
    history = await client.get(f"/chat/history/{session_id}", headers=headers_a)
    assert history.status_code == 200
