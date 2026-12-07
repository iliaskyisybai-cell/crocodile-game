# Крокодил — PWA-игра для iPhone

Чистый HTML/CSS/JS, без сборки и сервера. Работает офлайн после первой загрузки.

## Запуск на MacBook
```bash
cd crocodile-game
python3 -m http.server 8000   # или: npx serve
```
Откройте http://localhost:8000. (Service Worker работает на localhost и на https.)
Для проверки на iPhone в одной Wi-Fi сети откройте `http://IP-вашего-Mac:8000`.

## GitHub
```bash
cd crocodile-game
git init && git add . && git commit -m "Крокодил"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/crocodile-game.git
git push -u origin main
```
## GitHub Pages
Репозиторий → Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, папка `/ (root)` → Save.
Через минуту игра будет на `https://ВАШ_ЛОГИН.github.io/crocodile-game/`.

## На главный экран iPhone
Откройте ссылку в Safari → кнопка «Поделиться» → «На экран Домой» → «Добавить».

## Слова
Файлы `data/ru-words.js` и `data/kz-words.js` — слова через запятую по уровням easy / medium / hard. После правок увеличьте `CACHE` в `service-worker.js` (например, `croc-v2`), чтобы телефон подтянул обновление.
