# Kambar — Деплой на Ubuntu сервер

## Требования к серверу
- Ubuntu 22.04 или 24.04
- Минимум 2 GB RAM, 20 GB диска
- Открытые порты: **80** (HTTP), **22** (SSH), **40000–40100/UDP** (голосовые звонки)

---

## Шаг 1 — Скопировать файлы на сервер

С вашей Windows-машины выполните в PowerShell:

```powershell
# Замените user@IP на ваши данные
scp -r D:\Kambar user@YOUR_SERVER_IP:/home/user/kambar
```

Или через FileZilla / WinSCP — скопируйте папку `D:\Kambar` в `/home/user/kambar` на сервере.

---

## Шаг 2 — Подключиться к серверу

```bash
ssh user@YOUR_SERVER_IP
cd /home/user/kambar
```

---

## Шаг 3 — Создать файл `.env`

```bash
cp .env.example .env
nano .env
```

Обязательно заполните:

```env
# Секретный ключ JWT (минимум 32 символа, любая случайная строка)
SECRET_KEY=вставьте-сюда-длинную-случайную-строку-32-символа

# Пароли базы данных
POSTGRES_USER=kambar
POSTGRES_PASSWORD=придумайте-надёжный-пароль
POSTGRES_DB=kambar

# Пароль Redis
REDIS_PASSWORD=придумайте-пароль-redis

# MinIO (хранилище файлов)
MINIO_ROOT_USER=kambar_minio
MINIO_ROOT_PASSWORD=придумайте-пароль-minio
MINIO_ACCESS_KEY=kambar_minio
MINIO_SECRET_KEY=придумайте-пароль-minio

# CORS — укажите IP или домен вашего сервера
CORS_ORIGINS=http://YOUR_SERVER_IP
```

Чтобы сгенерировать случайный `SECRET_KEY`:
```bash
openssl rand -hex 32
```

---

## Шаг 4 — Запустить деплой

```bash
sudo bash deploy.sh
```

Скрипт автоматически:
1. Установит Docker (если не установлен)
2. Выполнит миграции базы данных
3. Соберёт и запустит все контейнеры

---

## Шаг 5 — Открыть приложение

```
http://YOUR_SERVER_IP
```

Микрофон для звонков работает на `localhost`. Если нужен доступ с других устройств по IP — нужен HTTPS (см. ниже).

---

## Управление сервисами

```bash
# Посмотреть статус
docker compose -f docker-compose.prod.yml ps

# Посмотреть логи
docker compose -f docker-compose.prod.yml logs -f

# Логи конкретного сервиса
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml logs -f nginx

# Остановить всё
docker compose -f docker-compose.prod.yml down

# Перезапустить один сервис
docker compose -f docker-compose.prod.yml restart backend

# Обновить код и пересобрать
git pull  # или скопируйте новые файлы
docker compose -f docker-compose.prod.yml up -d --build

# Выполнить миграции вручную
docker compose -f docker-compose.prod.yml run --rm backend alembic upgrade head
```

---

## Структура сервисов

| Контейнер        | Описание                        | Порт (внутренний) |
|------------------|---------------------------------|-------------------|
| `kambar_nginx`   | Обратный прокси                | 80 (публичный)    |
| `kambar_frontend`| React SPA (статика)             | 80                |
| `kambar_backend` | FastAPI                         | 8000              |
| `kambar_postgres`| PostgreSQL 16                   | 5432              |
| `kambar_redis`   | Redis 7                         | 6379              |
| `kambar_minio`   | Хранилище файлов (S3-совместим)| 9000              |
| `kambar_celery`  | Фоновые задачи                  | —                 |
| `kambar_media`   | WebRTC media server             | 3000              |

---

## HTTPS (опционально, для звонков с других устройств)

Если у вас есть домен — установите Certbot:

```bash
apt install -y certbot
certbot certonly --standalone -d ваш.домен.ru

# Скопируйте сертификаты
mkdir -p docker/nginx/certs
cp /etc/letsencrypt/live/ваш.домен.ru/fullchain.pem docker/nginx/certs/cert.pem
cp /etc/letsencrypt/live/ваш.домен.ru/privkey.pem docker/nginx/certs/key.pem
```

Затем отредактируйте `docker/nginx/nginx.prod.conf` — добавьте `listen 443 ssl` блок аналогично примеру ниже:

```nginx
server {
    listen 443 ssl;
    ssl_certificate     /etc/nginx/certs/cert.pem;
    ssl_certificate_key /etc/nginx/certs/key.pem;
    # ... остальные location блоки
}
```

И обновите в `docker-compose.prod.yml` volumes nginx:
```yaml
volumes:
  - ./docker/nginx/certs:/etc/nginx/certs:ro
  - ./docker/nginx/nginx.prod.conf:/etc/nginx/nginx.conf:ro
```

---

## Решение проблем

**nginx не стартует:**
```bash
docker logs kambar_nginx
```

**Backend не стартует:**
```bash
docker logs kambar_backend
# Проверьте что .env заполнен правильно
```

**Не работает микрофон / звонки:**
- На `http://localhost` — работает (secure context)
- На `http://IP` — не работает, нужен HTTPS
- Решение: подключитесь к серверу через SSH tunnel:
  ```bash
  ssh -L 8080:localhost:80 user@YOUR_SERVER_IP
  # Открывайте http://localhost:8080
  ```
