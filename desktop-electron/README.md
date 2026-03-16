# Kambar Desktop Electron

Отдельная Electron-оболочка для Kambar. Веб-дизайн остаётся тем же, что и в основном приложении, но теперь это уже не просто браузерная вкладка: внутри лежит локальный frontend-бандл, desktop-shell и прокси к backend.

## Что уже есть

- frameless/hidden title bar с аккуратным overlay
- свой desktop chrome с брендом и кнопками окна
- тёмный splash-screen в стиле Kambar
- сохранение размера и позиции окна
- открытие внешних ссылок в обычном браузере
- локальный сервер для встроенного frontend
- прокси для `/api` и `/ws`
- сборка под Windows (`nsis` и `portable`)

## Структура

- `package.json` — Electron и сборка
- `config/app-config.json` — адрес вашего Kambar
- `renderer-dist/` — встроенный frontend-бандл
- `electron/main.cjs` — основное окно, splash, навигация, безопасность
- `electron/local-server.cjs` — локальная раздача frontend и proxy
- `electron/inject-desktop-shell.cjs` — desktop chrome поверх интерфейса
- `electron/preload.cjs` — безопасный preload
- `build/icon.png` — иконка-основа

## Как подготовить под Windows

1. Скопируйте папку `desktop-electron` на Windows-машину.
2. Установите Node.js LTS.
3. Откройте `config/app-config.json`.
4. Проверьте `backendOrigin`. По умолчанию уже стоит:

```json
{
  "backendOrigin": "https://185.129.48.238"
}
```

## Команды

```bash
npm install
npm run start
npm run dist:win
```

## Что получится

- `release/` — готовые Windows-артефакты
- `.exe` инсталлятор
- portable-версия без установки

## Важно

- Desktop-приложение использует локальный `renderer-dist/`, поэтому интерфейс остаётся тем же, что в текущем веб-Kambar.
- Наружу нужен только `backendOrigin` для API и WebSocket.
- Внутри уже лежит `frontend-app/`, поэтому перед `start` и `dist:win` Electron сам собирает свежий frontend, а потом синхронизирует его в `renderer-dist/`.
