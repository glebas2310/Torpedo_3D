# TORPEDO 3D

Интерактивная 3D-модель стадиона «Торпедо» во Владимире. Выбор кресел, вид с места, демо-бронирование, матч 11 на 11 и зрители с режимом «Солдаут». Рассадка приблизительная, брони сохраняются в браузере.

**Стек** — TypeScript, Three.js, Vite, IndexedDB.

## Запуск

Нужны Node.js 22.13+, pnpm 11.25 и браузер с WebGL 2.

```sh
git clone https://github.com/glebas2310/Torpedo_3D.git
cd Torpedo_3D
pnpm install --frozen-lockfile
pnpm dev
```

Откройте адрес из терминала. Для просмотра с кресла найдите `01-03-12`.

Сборка — `pnpm build`, предпросмотр — `pnpm preview`. Готовые файлы — в `dist/`. Путь для размещения в подпапке задаётся через `.env.example`.

Код разделён на `src/ui` (интерфейс), `src/domain` (логика), `src/three` (3D) и `src/storage` (брони).
