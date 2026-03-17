# Kambar — Developer Guide

Discord-подобная платформа реального времени: текстовые и голосовые каналы, личные сообщения, P2P и групповые звонки.

**Стек:** FastAPI · PostgreSQL · Redis · MinIO · React 18 · Zustand · mediasoup SFU · WebSocket

---

## Содержание

1. [Архитектура](#архитектура)
2. [Требования и быстрый старт](#требования-и-быстрый-старт)
3. [Переменные окружения](#переменные-окружения)
4. [Backend](#backend)
5. [Frontend](#frontend)
6. [Media Server (SFU)](#media-server-sfu)
7. [WebSocket протокол](#websocket-протокол)
8. [База данных и миграции](#база-данных-и-миграции)
9. [Полезные команды](#полезные-команды)

---

## Архитектура

```
Browser / Electron
       │
       ├─ HTTP  ──► FastAPI (8000)  ──► PostgreSQL (5433)
       │                             ├─► Redis (6379)
       │                             └─► MinIO (9000/9001)
       │
       ├─ WS    ──► FastAPI /ws  (JWT auth via query param)
       │
       └─ WebRTC ─► media-server (3000, mediasoup SFU)
```

- **Backend** — FastAPI + SQLAlchemy (async) + Alembic. Один процесс, без Celery в dev-режиме.
- **Frontend** — Vite + React 18 + Zustand (state) + TanStack Query (server cache) + Radix UI.
- **Media Server** — Node.js + mediasoup SFU + Socket.IO для сигнализации.
- **Object Storage** — MinIO (S3-совместимый); аватары → бакет `avatars`, файлы → `files`.
- **Real-time** — собственный WebSocket менеджер поверх FastAPI, без сторонних брокеров сообщений в WebSocket слое.

---

## Требования и быстрый старт

### Минимальные требования

| Инструмент | Версия |
|---|---|
| Docker Desktop | последняя |
| Node.js | 20+ |
| Python | 3.10+ |

### Одна команда (Windows)

```bat
start.bat
```

Скрипт запускает Docker-сервисы (postgres, redis, minio), применяет Alembic-миграции, поднимает uvicorn и Vite dev-сервер.

### Ручной запуск (3 терминала)

**Терминал 1 — инфраструктура:**
```bat
docker compose up -d postgres redis minio
```

**Терминал 2 — backend:**
```bat
cd backend
python -m venv venv
venv\Scripts\pip install -r requirements.txt
venv\Scripts\alembic upgrade head
venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Терминал 3 — frontend:**
```bat
cd frontend
npm install
npm run dev
```

**Терминал 4 — media server (опционально, только для голосовых каналов):**
```bat
cd media-server
npm install
npm run dev
```

### Адреса сервисов

| Сервис | URL |
|---|---|
| Приложение (React) | http://localhost:5173 |
| Swagger UI | http://localhost:8000/api/docs |
| ReDoc | http://localhost:8000/api/redoc |
| OpenAPI JSON | http://localhost:8000/api/openapi.json |
| MinIO Console | http://localhost:9001 |
| Media Server health | http://localhost:3000/health |

---

## Переменные окружения

Скопируй `.env.example` → `.env` в корне проекта. Конфиг читается через `pydantic-settings`; все поля с дефолтами для локальной разработки уже прописаны в `backend/app/config.py`.

| Переменная | Описание | Dev-дефолт |
|---|---|---|
| `SECRET_KEY` | Ключ подписи JWT (мин. 32 символа) | встроенный dev-ключ |
| `ALGORITHM` | Алгоритм JWT | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | TTL access-токена | `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | TTL refresh-токена | `30` |
| `DATABASE_URL` | asyncpg URL для SQLAlchemy | `postgresql+asyncpg://...@localhost:5433/kambar` |
| `REDIS_URL` | Redis URL с паролем | `redis://:...@localhost:6379/0` |
| `MINIO_ENDPOINT` | Хост:порт MinIO | `localhost:9000` |
| `MINIO_PUBLIC_URL` | Публичный URL для браузера (прод) | пусто (используется `MINIO_ENDPOINT`) |
| `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` | Credentials MinIO | см. `.env.example` |
| `RESEND_API_KEY` | API-ключ для отправки email (Resend) | пусто (email отключён) |
| `MEDIA_SERVER_URL` | URL media-server | `http://localhost:3000` |
| `MEDIA_SERVER_SECRET` | Общий секрет backend ↔ media-server | `media-server-secret` |
| `CORS_ORIGINS` | Разрешённые origins через запятую | `http://localhost:5173` |
| `RATE_LIMIT_LOGIN_MAX` | Макс. попыток логина за окно | `5` |
| `RATE_LIMIT_LOGIN_WINDOW` | Окно rate-limit логина (сек) | `900` |

**Frontend** переменные (в `frontend/.env.local`):

| Переменная | Описание |
|---|---|
| `VITE_API_URL` | Базовый URL API (пусто = same-origin) |
| `VITE_WS_URL` | WebSocket URL (пусто = автоопределение) |

---

## Backend

### Стек и зависимости

```
fastapi 0.110        — ASGI-фреймворк
sqlalchemy 2.0       — async ORM
asyncpg 0.29         — PostgreSQL async драйвер
alembic 1.13         — миграции БД
pydantic v2          — валидация / сериализация
python-jose          — JWT (HS256)
passlib[bcrypt]      — хэширование паролей
redis[hiredis] 5.0   — кэш, presence, pub/sub
boto3                — S3/MinIO клиент
slowapi              — rate limiting (Starlette)
loguru               — логирование
Pillow               — ресайз аватаров
```

### Структура `backend/app/`

```
app/
├── main.py          — создание FastAPI-приложения, lifespan, CORS, роутеры
├── config.py        — Settings (pydantic-settings), читает .env
├── database.py      — async engine, AsyncSessionLocal, Base
├── redis.py         — глобальный Redis-клиент
├── api/             — REST-роутеры (подключены с префиксом /api/v1)
│   ├── auth.py
│   ├── users.py
│   ├── groups.py
│   ├── rooms.py
│   ├── messages.py
│   └── friends.py
├── core/
│   ├── dependencies.py  — get_current_user, пагинация
│   ├── security.py      — create/decode JWT, bcrypt
│   ├── permissions.py   — проверки прав (owner, member, ...)
│   └── exceptions.py    — кастомные HTTP-исключения
├── models/          — SQLAlchemy ORM модели
├── schemas/         — Pydantic схемы (request / response)
├── services/        — бизнес-логика (не зависит от HTTP)
├── tasks/           — Celery-задачи (email, медиа)
└── ws/              — WebSocket слой
    ├── router.py    — /ws endpoint, auth, presence
    ├── manager.py   — ConnectionManager (user→ws, комнаты)
    └── handlers.py  — обработчики WS-событий
```

### REST API — полный список эндпоинтов

Все маршруты имеют префикс `/api/v1`. Аутентификация — Bearer-токен в заголовке `Authorization`.

#### Auth `/auth`
| Метод | Путь | Описание |
|---|---|---|
| POST | `/auth/register` | Регистрация |
| POST | `/auth/login` | Логин → access + refresh токены |
| POST | `/auth/refresh` | Обновление access-токена |
| POST | `/auth/logout` | Отзыв refresh-токена |
| POST | `/auth/verify-email` | Подтверждение email по коду |
| POST | `/auth/forgot-password` | Запрос сброса пароля |
| POST | `/auth/reset-password` | Установка нового пароля по токену |

#### Users `/users`
| Метод | Путь | Описание |
|---|---|---|
| GET | `/users/me` | Текущий пользователь |
| PATCH | `/users/me` | Обновление профиля |
| PUT | `/users/me/avatar` | Загрузка аватара (multipart) |
| POST | `/users/me/change-password` | Смена пароля |
| GET | `/users/search?q=` | Поиск пользователей |
| GET | `/users/{user_id}` | Публичный профиль |

#### Groups (серверы) `/groups`
| Метод | Путь | Описание |
|---|---|---|
| GET | `/groups` | Мои группы |
| POST | `/groups` | Создать группу |
| GET | `/groups/dm` | Список DM-диалогов |
| POST | `/groups/dm/{user_id}` | Открыть DM с пользователем |
| GET | `/groups/{group_id}` | Инфо о группе |
| PATCH | `/groups/{group_id}` | Редактировать группу |
| DELETE | `/groups/{group_id}` | Удалить группу |
| PUT | `/groups/{group_id}/icon` | Загрузить иконку группы |
| POST | `/groups/join` | Вступить по invite-коду |
| POST | `/groups/{group_id}/invite` | Пригласить пользователя |
| GET | `/groups/{group_id}/members` | Участники группы |
| PATCH | `/groups/{group_id}/members/{user_id}` | Изменить роль участника |
| POST | `/groups/{group_id}/leave` | Покинуть группу |
| DELETE | `/groups/{group_id}/members/{user_id}` | Кикнуть участника |

#### Rooms (каналы) `/rooms`
| Метод | Путь | Описание |
|---|---|---|
| GET | `/groups/{group_id}/rooms` | Каналы группы |
| POST | `/groups/{group_id}/rooms` | Создать канал |
| PATCH | `/groups/{group_id}/rooms/{room_id}` | Редактировать канал |
| DELETE | `/groups/{group_id}/rooms/{room_id}` | Удалить канал |
| GET | `/rooms/{room_id}/voice/participants` | Участники голосового канала |
| POST | `/rooms/{room_id}/voice/join` | Войти в голосовой канал |
| POST | `/rooms/{room_id}/voice/leave` | Выйти из голосового канала |

#### Messages `/rooms`
| Метод | Путь | Описание |
|---|---|---|
| GET | `/rooms/unread` | Количество непрочитанных по каналам |
| GET | `/rooms/{room_id}/messages` | История сообщений (пагинация cursor) |
| POST | `/rooms/{room_id}/messages` | Отправить сообщение |
| POST | `/rooms/{room_id}/messages/upload` | Отправить файл (multipart) |
| PATCH | `/rooms/{room_id}/messages/{message_id}` | Редактировать сообщение |
| DELETE | `/rooms/{room_id}/messages/{message_id}` | Удалить сообщение |
| POST | `/rooms/{room_id}/messages/{message_id}/reactions` | Добавить реакцию |
| DELETE | `/rooms/{room_id}/messages/{message_id}/reactions/{emoji}` | Убрать реакцию |
| POST | `/rooms/{room_id}/read` | Отметить канал прочитанным |

#### Friends `/friends`
| Метод | Путь | Описание |
|---|---|---|
| GET | `/friends` | Список друзей |
| GET | `/friends/requests` | Входящие/исходящие заявки |
| POST | `/friends/request` | Отправить заявку в друзья |
| POST | `/friends/{friendship_id}/accept` | Принять заявку |
| POST | `/friends/{friendship_id}/reject` | Отклонить заявку |
| DELETE | `/friends/{friendship_id}` | Удалить из друзей |

### Аутентификация и авторизация

- **Access-токен** (JWT, `HS256`, TTL 15 мин) — передаётся в `Authorization: Bearer <token>`.
- **Refresh-токен** — хранится в таблице `refresh_tokens` (bcrypt-hash). При отзыве (logout) запись помечается `revoked=true`.
- **Frontend** реализует автоматический refresh: при 401 ответе запросы ставятся в очередь, выполняется `/auth/refresh`, затем повторяются (`apiClient` в `frontend/src/api/client.ts`).
- **Rate limit** на `/auth/login` — 5 попыток за 15 минут (slowapi + Redis).

### Модели БД

| Таблица | Описание |
|---|---|
| `users` | Пользователи; UUID PK; поля: username, email, nickname, avatar_url, status, role |
| `refresh_tokens` | Refresh-токены (bcrypt hash) с TTL |
| `email_verifications` | Коды подтверждения email |
| `password_resets` | Токены сброса пароля |
| `groups` | Серверы/DM-группы; поле `is_dm` отличает DM от сервера |
| `group_members` | M2M users↔groups; роль: `owner` / `admin` / `member` |
| `rooms` | Каналы (текстовые / голосовые) внутри группы |
| `messages` | Сообщения; поддержка reply (`reply_to_id`), реакции (JSONB), файловые вложения |
| `friendships` | Статусная машина: `pending` → `accepted` / `rejected` / `blocked` |
| `voice_sessions` | Активные участники голосовых каналов |

---

## Frontend

### Стек

```
React 18 + TypeScript
Vite 5               — сборка / dev-сервер
Zustand 4            — глобальное состояние
TanStack Query 5     — серверный кэш и мутации
Axios                — HTTP-клиент с interceptors
React Router 6       — маршрутизация
Radix UI             — headless-компоненты
Tailwind CSS 3       — стили
Zod + react-hook-form — валидация форм
simple-peer          — WebRTC P2P (личные звонки)
```

### Структура `frontend/src/`

```
src/
├── api/             — axios-клиенты по доменам (auth, users, groups, messages, ...)
│   └── client.ts    — базовый apiClient с auto-refresh
├── store/           — Zustand-сторы
│   ├── authStore.ts      — isAuthenticated, user, токены
│   ├── chatStore.ts      — группы, активная комната, unread
│   ├── callStore.ts      — состояние P2P-звонка
│   ├── groupCallStore.ts — состояние группового звонка
│   └── voiceStore.ts     — голосовые участники комнаты
├── hooks/
│   ├── useWebSocket.ts   — подключение WS, диспатч событий в сторы
│   ├── useCall.ts        — P2P-звонки (simple-peer)
│   └── useGroupCall.ts   — групповые звонки (mediasoup)
├── components/
│   ├── layout/      — GroupBar, ChannelPanel, основной шелл
│   ├── chat/        — MessageList, MessageInput, FileUpload, Reactions
│   ├── call/        — IncomingCallNotice, CallModal, VoiceChannel UI
│   └── ui/          — переиспользуемые примитивы (Button, Avatar, ...)
└── pages/
    ├── auth/        — LoginPage, RegisterPage
    ├── ChatPage.tsx
    ├── SettingsPage.tsx
    └── LandingPage.tsx
```

### Роутинг

```
/               — LandingPage (публичная)
/login          — LoginPage  (GuestGuard)
/register       — RegisterPage (GuestGuard)
/app            — ProtectedLayout → ChatPage (AuthGuard)
/settings       — SettingsPage (AuthGuard)
```

### Состояние (Zustand)

- `authStore` — JWT-токены, данные текущего пользователя, `isAuthenticated`.
- `chatStore` — список групп, `activeGroupId`, `activeRoomId`, счётчики unread, флаг мобильного сайдбара.
- `callStore` — P2P-звонок: `status` (`idle/ringing/active`), remote peer, simple-peer instance.
- `groupCallStore` — групповой звонок: список участников, mediasoup транспорты/продюсеры/консьюмеры.
- `voiceStore` — участники голосового канала текущей группы.

---

## Media Server (SFU)

Находится в `media-server/`. Использует **mediasoup v3** как SFU (Selective Forwarding Unit) и **Socket.IO** для WebRTC-сигнализации.

### Архитектура

```
Browser ←──── Socket.IO signaling ────► media-server (Node.js)
          ←── WebRTC media (SRTP/DTLS) ──►
```

- Один process, пул mediasoup Workers (по числу CPU).
- Каждый голосовой канал = отдельная `Room` с собственным mediasoup Router.
- Peer (participant) имеет один Send-транспорт и один Recv-транспорт.

### Socket.IO события

| Событие | Направление | Описание |
|---|---|---|
| `joinRoom` | client → server | Войти в комнату, получить `routerRtpCapabilities` |
| `createTransport` | client → server | Создать WebRTC-транспорт (`send` или `recv`) |
| `connectTransport` | client → server | Подключить транспорт (DTLS exchange) |
| `produce` | client → server | Начать публикацию аудио/видео |
| `consume` | client → server | Подписаться на поток другого peer |
| `peerJoined` | server → client | Новый участник в комнате |
| `peerLeft` | server → client | Участник покинул комнату |
| `newProducer` | server → client | Появился новый поток |

### Настройка TURN

В `docker/coturn/turnserver.conf` — конфигурация coturn. Для локальной разработки TURN не нужен (loopback). Для прода задайте `TURN_URL`, `TURN_USER`, `TURN_PASSWORD` в `.env` и обновите config media-server.

---

## WebSocket протокол

Подключение: `ws://localhost:8000/ws?token=<access_token>`

JWT валидируется при подключении. При невалидном токене соединение закрывается с кодом `4001`.

### Формат сообщений

```json
{ "type": "event.name", "payload": { ... } }
```

### События клиент → сервер

| Тип | Payload | Описание |
|---|---|---|
| `ping` | — | Keepalive |
| `subscribe` | `{ room_id }` | Подписаться на канал (получать сообщения) |
| `unsubscribe` | `{ room_id }` | Отписаться от канала |
| `message.send` | `{ room_id, content, reply_to_id? }` | Отправить сообщение |
| `typing.start` | `{ room_id }` | Начал печатать |
| `typing.stop` | `{ room_id }` | Перестал печатать |
| `webrtc.signal` | `{ target_id, signal }` | WebRTC-сигнал |
| `voice.state` | `{ room_id, muted?, deaf? }` | Состояние микрофона/наушников |
| `call.invite` | `{ target_id }` | Пригласить на P2P-звонок |
| `call.accept/reject/end` | `{ caller_id }` | Ответ на P2P-звонок |
| `call.offer/answer/ice` | `{ target_id, ... }` | WebRTC SDP / ICE для P2P |
| `gcall.join/leave` | `{ room_id }` | Войти/выйти из группового голоса |
| `gcall.offer/answer/ice` | `{ room_id, ... }` | WebRTC SDP / ICE для группового звонка |

### События сервер → клиент

| Тип | Описание |
|---|---|
| `pong` | Ответ на ping |
| `subscribed` | Подтверждение подписки |
| `message.new` | Новое сообщение в канале |
| `message.updated` | Отредактированное сообщение |
| `message.deleted` | Удалённое сообщение |
| `typing.start/stop` | Индикатор печати другого пользователя |
| `presence.update` | Смена статуса (online/offline) друга |
| `call.*` / `gcall.*` | Ретрансляция P2P / групповых звонков |
| `error` | `{ message, event_type }` |

---

## База данных и миграции

Используется **Alembic** (async). Все миграции в `backend/alembic/versions/`.

```bash
# Применить все миграции
cd backend
alembic upgrade head

# Создать новую миграцию (после изменения моделей)
alembic revision --autogenerate -m "describe_change"

# Откатить одну миграцию
alembic downgrade -1

# Текущая версия
alembic current

# История
alembic history --verbose
```

> `env.py` в alembic настроен на async-режим через `run_async_migrations()`. `DATABASE_URL` читается из `app.config.settings`.

### Подключение к БД (локальная разработка)

```
Host:     localhost
Port:     5433   (не конфликтует с локальным PostgreSQL на 5432)
Database: kambar
User:     kambar
Password: (из .env / config.py)
```

Строка для GUI-клиентов (DBeaver, DataGrip):
```
postgresql://kambar:<password>@localhost:5433/kambar
```

---

## Полезные команды

### Docker

```bash
# Запустить только инфраструктуру
docker compose up -d postgres redis minio

# Полный стек в Docker
docker compose up -d

# Остановить (данные сохранятся)
docker compose stop

# Удалить всё включая volumes (осторожно!)
docker compose down -v

# Логи конкретного сервиса
docker compose logs -f backend
```

### База данных

```bash
# Список таблиц
docker exec kambar_postgres psql -U kambar -d kambar -c "\dt"

# Выполнить SQL
docker exec -it kambar_postgres psql -U kambar -d kambar

# Применить schema напрямую (минуя Alembic)
docker cp docker/postgres/schema.sql kambar_postgres:/tmp/schema.sql
docker exec kambar_postgres psql -U kambar -d kambar -f /tmp/schema.sql
```

### Backend

```bash
# Запуск с hot-reload
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Проверка линтером
ruff check app/

# Форматирование
ruff format app/
```

### Frontend

```bash
cd frontend
npm run dev        # dev-сервер (Vite HMR)
npm run build      # production-сборка
npm run preview    # превью production-сборки
npm run lint       # ESLint
```

### Media Server

```bash
cd media-server
npm run dev        # ts-node-dev с hot-reload
npm run build      # tsc → dist/
npm start          # node dist/index.js
```

### MinIO

```
Console: http://localhost:9001
User:    kambar_minio
Pass:    (из .env)
```

Бакеты создаются автоматически при старте backend (`services/storage.py → ensure_buckets()`).

---

## Структура всего репозитория

```
kambar/
├── backend/              — FastAPI (Python 3.10+)
│   ├── app/              — исходный код
│   ├── alembic/          — миграции БД
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/             — React + TypeScript + Vite
│   ├── src/
│   └── Dockerfile
├── media-server/         — mediasoup SFU (Node.js)
│   ├── src/
│   └── Dockerfile
├── desktop-electron/     — Electron-обёртка (опционально)
├── docker/
│   ├── nginx/            — nginx + SSL конфиги
│   ├── postgres/         — init.sql, schema.sql
│   └── coturn/           — TURN-сервер конфиг
├── docker-compose.yml        — dev
├── docker-compose.prod.yml   — production
├── .env.example          — шаблон переменных окружения
├── start.bat             — быстрый старт (Windows)
└── stop.bat              — остановка
```
