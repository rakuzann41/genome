# Genome в Docker Desktop

## 1. Откройте терминал

Запустите Docker Desktop и дождитесь запуска Linux Engine. В PowerShell:

```powershell
cd C:\Users\User\genome
docker version
docker compose version
```

Если PowerShell не находит Docker, добавьте каталог исполняемого файла на время текущей сессии:

```powershell
$env:Path += ";$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin"
docker version
```

## 2. Подготовьте настройки

Используйте существующий `.env.science`. Для свежей копии проекта скопируйте `.env.science.example` в `.env.science` и заполните ключи. Для предсказаний нужен `ALPHA_GENOME_API_KEY`. Для ассистента нужны `GROQ_API_KEY` и подтверждённый вами Free Plan в `GROQ_FREE_TIER_CONFIRMED`. Compose передаёт настройки приложению при запуске. Секреты исключены из контекста сборки.

## 3. Соберите и запустите

```powershell
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
docker compose logs -f app
```

Dockerfile собирает Next.js и Rust и устанавливает зависимости Python. Compose запускает образ приложения рядом с PostgreSQL. База использует отдельный том Docker, который сохраняется при обычной остановке. `Ctrl+C` в команде просмотра логов закроет только просмотр логов.

## 4. Проверьте пример

Откройте http://127.0.0.1:3001, нажмите «Открыть пример», затем «Создать задание». Дождитесь VEP, ClinVar, gnomAD и AlphaGenome. Откройте графики и нажмите «Объяснить весь результат». Новый запрос к каждому провайдеру учитывается в действующих квотах. Контейнер использует отдельную базу, поэтому прежний кэш Windows в нём отсутствует.

## 5. Измерьте память

Откройте второй PowerShell и во время анализа выполните:

```powershell
docker stats (docker compose ps -q app)
```

Смотрите `MEM USAGE`. Это память контейнера с Next.js, Rust и Python. PostgreSQL размещается отдельно и в этот замер не входит. Для проверки под ограничением Render:

```powershell
docker update --memory 512m --memory-swap 512m (docker compose ps -q app)
```

Пройдите сценарий снова. Если получили кэш для BRAF, такой прогон проверяет только чтение сохранённого результата. Для проверки вычисления нужен свежий запрос в тестовой базе. При сбое смотрите `docker compose logs app` и `docker inspect --format '{{.State.OOMKilled}}' (docker compose ps -aq app)`. Лимит применяется к созданному контейнеру и сбрасывается при его пересоздании.

Для автоматической проверки с установленными зависимостями проекта и Chrome:

```powershell
$env:PLAYWRIGHT_BASE_URL = "http://127.0.0.1:3001"
npx playwright test tests/e2e/prediction.spec.ts --workers=1
docker compose exec -T app cat /sys/fs/cgroup/memory.peak
```

2 декабря 2026 года свежий анализ BRAF прошёл в Docker Desktop с лимитом 512 МиБ и без swap. `docker stats` показал 203 МиБ до теста и 222 МиБ после. Пик cgroup за время жизни контейнера составил 268 МиБ. Событий OOM не было. Это замер одного анализа на ноутбуке. Скорость и пиковая память при параллельных запросах на Render требуют отдельного замера.

## 6. Остановите проект

```powershell
docker compose down
```

В следующий раз `docker compose up -d --wait` запустит существующий образ и подключит сохранённый том.
