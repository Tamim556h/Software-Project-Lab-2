# Condux Full-Stack Communication Test

Use these steps to verify communication from the React frontend through FastAPI
to PostgreSQL. Run commands from the repository root unless a different
directory is shown.

## Prerequisites

- Python 3.10 or newer (`python3 --version`).
- Node.js and npm (`node --version` and `npm --version`).
- Docker Engine/Desktop with Docker Compose (`docker --version` and
  `docker compose version`).
- A PostgreSQL container started by this project's `docker-compose.yml`. The
  Compose service is `postgres`, listens on host port `5432`, and uses the
  persistent `postgres_data` volume. The existing database settings are
  `enterprise_db` / `enterprise_user`; configure a local password in `.env`.

## Configure local environment

Create the root Compose environment file if it does not already exist. This
does not overwrite an existing `.env`:

```bash
cp -n .env.example .env
```

Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and
`JWT_SECRET_KEY` in `.env` if you change the example values. Keep the
PostgreSQL values consistent with `DATABASE_URL`. The checked-in example
values are for local development only.

For FastAPI running directly on the host, create its backend environment file
from **Terminal 2**:

```bash
cp -n backend/.env.example backend/.env
```

Keep its `DATABASE_URL` credentials in sync with the root `.env`.

For Vite, `frontend/.env.example` sets `VITE_API_BASE_URL` to
`http://localhost:8000/api/v1`. To configure a local frontend environment:

```bash
cd frontend
cp -n .env.example .env
```

## Start PostgreSQL

In **Terminal 1**, from the repository root:

```bash
docker compose up -d postgres
docker compose ps
```

Wait until the `postgres` service reports `healthy` before starting FastAPI.
The PostgreSQL healthcheck uses `pg_isready`.

To start the backend in Compose instead, use this from the repository root
(Compose waits for PostgreSQL's healthcheck):

```bash
docker compose up --build -d backend
docker compose ps
```

## Start FastAPI locally

When running FastAPI outside Docker, use **Terminal 2**. The existing backend
virtual environment is `backend/venv`; its `.env` is read when the working
directory is `backend`:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The local backend connects to `localhost:5432`. Keep this terminal running.
Do not run both the local backend and the Compose backend on host port `8000`
at the same time.

## Start the React frontend

In **Terminal 3**, from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally
`http://localhost:5173`). Keep this terminal running.

## Verify PostgreSQL

From the repository root:

```bash
docker compose ps
docker exec -it condux_postgres pg_isready -U enterprise_user -d enterprise_db
```

The readiness command should report that the server is accepting connections.
To open `psql` in the container:

```bash
docker exec -it condux_postgres psql -U enterprise_user -d enterprise_db
```

If you changed the example database credentials, use the matching values from
`.env` in these commands.

## Verify FastAPI and the database

Open these URLs in a browser:

- `http://localhost:8000/`
- `http://localhost:8000/api/v1/health`
- `http://localhost:8000/api/v1/db-test`

Or use curl:

```bash
curl http://localhost:8000/
curl http://localhost:8000/api/v1/health
curl http://localhost:8000/api/v1/db-test
```

Expected JSON with PostgreSQL available:

```json
{"message":"Condux FastAPI is running"}
```

```json
{"backend":"connected","database":"connected","status":"healthy"}
```

```json
{"result":1}
```

`/api/v1/health` returns an unhealthy status and reports the database as
disconnected when PostgreSQL cannot be reached. `/api/v1/db-test` returns
HTTP 503 with `{"detail":"Database connection failed"}` if `SELECT 1` fails.

## Verify the complete React → FastAPI → PostgreSQL path

With PostgreSQL, FastAPI, and Vite running, open the Vite URL. The Condux
System Health Dashboard automatically checks FastAPI and PostgreSQL. It also
displays the `SELECT 1` result. Select **Run checks again** to repeat the
requests.

Expected dashboard:

```text
Condux — System Health Dashboard
React Frontend: Connected
FastAPI Backend: Connected
PostgreSQL Database: Connected
Database Test: 1
Overall Status: Healthy
```

## Troubleshooting

- **Docker daemon not running:** Start Docker Desktop or the Docker Engine,
  then retry `docker compose up -d postgres`.
- **Docker permission denied:** Ensure your user can access the Docker
  daemon. On Linux, configure Docker group access or use an authorized
  `sudo -A docker compose ...` command.
- **PostgreSQL connection refused:** Check `docker compose ps` for a healthy
  `postgres` service and confirm host port `5432` is available. For local
  FastAPI, `DATABASE_URL` must use `localhost`; the Compose backend uses the
  Compose hostname `postgres`.
- **Incorrect database credentials:** Make `POSTGRES_USER`,
  `POSTGRES_PASSWORD`, and `POSTGRES_DB` match `DATABASE_URL` in the
  environment. A PostgreSQL data directory retains the credentials it was
  initialized with; changing environment values does not change credentials
  in an existing volume.
- **FastAPI import errors:** Activate `backend/venv`, install
  `backend/requirements.txt`, and run Uvicorn from the `backend` directory.
- **CORS errors:** Confirm the Vite origin (normally
  `http://localhost:5173`) is listed in `CORS_ORIGINS`, then restart FastAPI.
- **Axios network errors:** Confirm FastAPI is running on port `8000` and
  `frontend/.env` has `VITE_API_BASE_URL=http://localhost:8000/api/v1`.
  Restart Vite after changing the environment file.
- **Port conflicts:** Free ports `5432` (PostgreSQL), `8000` (FastAPI), or
  `5173` (Vite). PostgreSQL's host port can be changed with `POSTGRES_PORT`
  in the root `.env`; update `DATABASE_URL` in `backend/.env` to match when
  running FastAPI locally. For example, set `POSTGRES_PORT=55432` in the root
  `.env` and use
  `postgresql+psycopg://enterprise_user:enterprise_password@localhost:55432/enterprise_db`
  in `backend/.env`. The Compose backend uses the internal PostgreSQL port and
  does not need that URL change.

## Stop services safely

Stop the Compose services without removing the PostgreSQL data volume:

```bash
docker compose stop
```

Alternatively, `docker compose down` removes the containers and network but
keeps named volumes by default. **Do not** run `docker compose down -v` if you
want to retain PostgreSQL data. Stop locally running FastAPI and Vite with
`Ctrl+C` in their respective terminals.