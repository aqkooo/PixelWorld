# Оболочки PixelWorld

Обе открывают один и тот же `dist/PixelWorld.html`, сначала соберите его командой `pnpm offline`.

- `android/` — WebView на весь экран. «Назад» закрывает верхнее окно игры, экспорт и снимки попадают в «Загрузки/PixelWorld», импорт открывает выбор файла. Разрешений не просит. Сборка без Gradle: `ANDROID_JAR=… KEYS=… bash wrappers/android/build.sh PixelWorld.apk`. Ключ подписи хранится вне репозитория.
- `windows/` — окно Electron, F11 на весь экран, сеть закрыта. Скопируйте `PixelWorld.html` в эту папку, затем `npm install` и `npm run dist`. Файл не подписан, поэтому Windows может показать предупреждение SmartScreen.
