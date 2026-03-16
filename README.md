# Kambar — Modern Communication Platform

Discord-like платформа на FastAPI + React + PostgreSQL + Redis + mediasoup.

---

## Быстрый старт (Windows)

### Требования
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — должен быть запущен
- Node.js 20+ (для frontend)
- Python 3.10+ (для backend)

### Запуск одной командой

```
Просто дважды кликни: start.bat
```

Или вручную — **3 терминала**:

**Терминал 1 — Базы данных:**
```bat
docker compose up -d postgres redis minio
```

**Терминал 2 — Backend:**
```bat
cd backend
venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
(env переменные уже прописаны в start.bat)

**Терминал 3 — Frontend:**
```bat
cd frontend
npm run dev
```

---

## Адреса после запуска

| Сервис | Адрес |
|---|---|
| **Приложение** | http://localhost:5173 |
| **API Docs (Swagger)** | http://localhost:8000/api/docs |
| **MinIO (файлы/аватары)** | http://localhost:9001 |

---

## Данные для подключения

### PostgreSQL (Docker — порт 5433, не конфликтует с локальным PG 18)
| Параметр | Значение |
|---|---|
| Host | localhost |
| Port | **5433** |
| Database | kambar |
| User | kambar |
| Password | LazerLazer12150305! |

Строка подключения (для DBeaver, DataGrip и т.д.):
```
postgresql://kambar:LazerLazer12150305!@localhost:5433/kambar
```

### Redis
| Параметр | Значение |
|---|---|
| Host | localhost |
| Port | 6379 |
| Password | LazerLazer12150305! |

### MinIO (Object Storage)
| Параметр | Значение |
|---|---|
| Console URL | http://localhost:9001 |
| User | kambar_minio |
| Password | LazerLazer12150305! |

---

## Структура проекта

```
Kambar/
├── backend/          — FastAPI (Python)
│   ├── app/
│   │   ├── api/      — REST endpoints
│   │   ├── ws/       — WebSocket
│   │   ├── models/   — SQLAlchemy модели
│   │   ├── schemas/  — Pydantic схемы
│   │   ├── services/ — Бизнес логика
│   │   └── core/     — Auth, права, зависимости
│   └── alembic/      — Миграции БД
├── frontend/         — React + TypeScript + Vite
│   └── src/
│       ├── api/      — HTTP клиенты
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       └── store/    — Zustand
├── media-server/     — mediasoup SFU (Node.js)
├── docker/           — Nginx, PostgreSQL init
├── start.bat         — Запуск всего
├── stop.bat          — Остановка
└── .env              — Все переменные среды
```

---

## Полезные команды

```bash
# Посмотреть состояние БД
docker exec kambar_postgres psql -U kambar -d kambar -c "\dt"

# Пересоздать схему БД (если нужно)
docker cp docker\postgres\schema.sql kambar_postgres:/tmp/schema.sql
docker exec kambar_postgres psql -U kambar -d kambar -f /tmp/schema.sql

# Остановить контейнеры (данные сохранятся)
docker compose stop

# Удалить всё включая данные (осторожно!)
docker compose down -v
```
