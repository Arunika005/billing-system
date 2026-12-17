# Installation and Startup Guide

## Prerequisites

- Windows 10 or later with PowerShell.
- Python 3.11 or later. This workspace's verification environment used Python 3.13.5.
- Node.js 22 or later with npm. This workspace's verification environment used Node.js 24.16.0 and npm 11.13.0.
- Git is optional if the project source is already available locally.

No separate SQLite installation or cloud credentials are required.

## Install Dependencies

Open PowerShell at the repository root:

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Set-Location frontend
npm ci
```

`npm ci` uses the committed frontend lockfile. If dependency installation is already complete, continue with the startup instructions.

## Built Local Demonstration Mode

Build the frontend and start the combined local Flask application:

```powershell
Set-Location frontend
npm run build
Set-Location ..
backend\.venv\Scripts\python.exe run.py
```

Open **http://127.0.0.1:5000**. Keep the PowerShell window open while using the application. This serves the built frontend and API from one local process. Although the built UI is used, `run.py` uses Flask's built-in development server; do not expose it directly to the public internet.

## Development Mode

Use two PowerShell windows.

**Window 1 — Flask API:**

```powershell
backend\.venv\Scripts\python.exe run.py
```

**Window 2 — Vite frontend** (open PowerShell at the repository root):

```powershell
Set-Location frontend
npm run dev
```

Open **http://localhost:5173**. The Vite configuration forwards `/api` requests to Flask at `http://127.0.0.1:5000`.

## Database Location and Safe Demo Data

By default, the application stores data in:

```text
backend\instance\supermarket.db
```

The launcher initializes the schema and inserts sample data when the selected database has no products. It does not reset a populated database on startup. Existing records persist between launches.

For a separate demonstration database, set the path before launching:

```powershell
$env:SUPERMARKET_DB_PATH = Join-Path $env:TEMP 'KairaliFreshDemo\demo.sqlite'
backend\.venv\Scripts\python.exe run.py
```

Choose a new, dedicated file path for a clean demo. The application will initialize and seed that file. Do not point this setting at a database containing real operational data. The environment variable applies to that PowerShell process and its child process.

## Testing Commands

From the repository root:

```powershell
Set-Location backend
.venv\Scripts\python.exe -m pytest
.venv\Scripts\ruff.exe check .
Set-Location ..\frontend
npm test
npx tsc --noEmit
npm run build
```

## Troubleshooting

- **The frontend cannot reach the API:** In development mode, confirm the Flask process is running at port 5000. The Vite proxy target is fixed to this local port.
- **Port 5000 or 5173 is already in use:** Close the application using that port or configure a coordinated alternative in the Flask/Vite setup. Do not terminate an unknown process.
- **The page says the built UI is missing:** From `frontend`, run `npm run build`, then restart `run.py`.
- **Python module/import error:** Confirm the virtual environment exists and install `backend\requirements.txt` from the repository root.
- **`npm` or `node` is not recognized:** Install Node.js and reopen PowerShell so PATH changes are available.
- **Database is locked:** Close other application instances using the same SQLite path, then retry. Do not delete the database to clear the error.
- **Unexpected or private records appear:** Stop the demo and check `SUPERMARKET_DB_PATH`. Use a separate new demo database rather than resetting a database with valuable data.
- **A default database needs sample data:** Only use the seed reset command if the selected database is known to be disposable. The command can delete the selected SQLite file; back up important data first.
