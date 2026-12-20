# TORPEDO 3D

Интерактивная 3D-модель стадиона «Торпедо» во Владимире. Выбор кресел, вид с места, демо-бронирование, матч 11 на 11 и зрители с режимом «Солдаут». Рассадка приблизительная, брони сохраняются в браузере.

**Стек** — TypeScript, Three.js, Vite, IndexedDB.

## Windows

[Скачать EXE для Windows x64](https://github.com/glebas2310/Torpedo_3D/releases/latest/download/TORPEDO-3D-Windows-x64.exe). Скачайте и запустите файл.

## Запуск

Нужны Node.js 22.13+, pnpm 11.25 и браузер с WebGL 2.

```sh
git clone https://github.com/glebas2310/Torpedo_3D.git
cd Torpedo_3D
pnpm install --frozen-lockfile
pnpm dev
```

Откройте адрес из терминала. Нажмите на подсвеченный сектор, затем на кресло. Для поиска по коду нажмите «Выбрать место», затем значок лупы и введите `01-03-12`.

Сборка — `pnpm build`, предпросмотр — `pnpm preview`. Готовые файлы — в `dist/`. Путь для размещения в подпапке задаётся через `.env.example`.

Сборка EXE — `pnpm dist:win` на Windows. Результат — `release/TORPEDO-3D-Windows-x64.exe`.

Код разделён на `src/ui` (интерфейс), `src/domain` (логика), `src/three` (3D) и `src/storage` (брони).
