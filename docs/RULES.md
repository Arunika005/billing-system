# Engineering & Quality Rules — Person 2

**Applies To:** Branch `feature/product-inventory-purchase-management` and all Person 2 deliverables.

---

## 1. Directory & Code Hygiene

- **Keep Directories Clean:** Production code belongs strictly in `frontend/`, `backend/`, `docs/`, and `run.py`. Never leave scratch scripts, `.db` binaries, `node_modules/`, `__pycache__/`, or debug logs tracked in Git.
- **File & Function Size:** Keep source files focused (target 150–350 lines, hard max 600) and functions small (<50 lines, shallow nesting ≤ 3–4 levels). Extract shared logic instead of duplicating across modules.
- **Zero Dead Code:** Remove unused imports, commented-out blocks, and obsolete helpers immediately.
- **No Magic Literals:** Define GST slabs, payment modes, movement types, and default reorder levels in `backend/config.py` and shared TypeScript constants.

---

## 2. Backend & Data Integrity Rules (Python Flask + SQLite)

- **Strict Typing & Docstrings:** Annotate all service functions and route helpers with Python type hints and concise docstrings.
- **Parameterized SQL Only:** Never concatenate or f-string user input into SQL statements. Always use `?` parameter binding.
- **Single Stock Mutation Boundary:** Never update `products.stock_qty` outside `InventoryService`. Every stock change must execute inside `transaction(conn)` and write a matching `stock_movements` audit row and `sync_outbox` row.
- **Non-Negative Stock Invariant:** Never allow `stock_qty < 0`. Enforce in both `InventoryService` (`InsufficientStockError`, HTTP `409`) and SQLite `CHECK (stock_qty >= 0)`.
- **Explicit Error Handling:** Never swallow exceptions with bare `except:` or empty handlers. Return structured JSON errors (`400`, `404`, `409`, `422`) and log unexpected `500` failures cleanly.

---

## 3. Frontend & Design Rules (React + TypeScript + Astryx + 21st.dev)

- **TypeScript Strict Mode:** Never use `any`; define explicit request/response data types in `frontend/src/api/types.ts`.
- **Astryx Workflow:** Always check component props via `npx astryx component <Name>` before usage. Keep `vellum-cobalt` theme tokens, `"Noto Sans Malayalam"` bilingual font stack, and the `@layer` import order in `index.css` consistent across every page.
- **2-Mode Screen Discipline:** Keep Operational screens (`Products`, `Inventory`, `New Purchase`, `Suppliers`) free of KPI card grids, charts, ambient beams/shimmers, and hover-only `HoverCard` tooltips. Restrict charts and `NumberTicker` scorecards strictly to `ReportsPage`.
- **1366×768 & Keyboard Contract:** Operational ledgers must take 100% table width up to `1440px` (`Drawer`/`BottomSheet` for edits), expose `/` (`F8`), `↑`/`↓`, `Enter`, `?` keyboard flows with a WCAG `2.1.4` toggle, and verify bilingual Malayalam + English rows at `1366×768`, `1440×900`, and `390×844` with zero horizontal overflow.
- **Full Interactive States:** Every data view must handle **Loading** (`Skeleton`), **Empty** (`EmptyState` with recovery CTA), **Error** (inline `Banner` or `Toast`), and **Success** states.
- **Client + Server Validation:** Client checks provide immediate UX feedback; backend services remain the authoritative validation boundary.

---

## 4. Testing & Verification Gates

Follow **TDD (Red → Green → Refactor)** for business logic, stock math, purchases, and reports:
1. **Backend Tests & Lint (Target 80%+ Coverage):**
   ```bash
   cd backend && .venv/bin/pytest -v --cov=. --cov-report=term-missing && .venv/bin/ruff check .
   ```
2. **Frontend Typecheck, Unit/UI Tests, Build & Astryx Check:**
   ```bash
   cd frontend && npx tsc --noEmit && npm test && npm run build && npx astryx doctor --built dist
   ```
3. **Rule:** Never mark a task complete or commit failing tests, lint errors, visual regressions, or unverified UI changes.

---

## 5. Git Workflow

- Work exclusively on `feature/product-inventory-purchase-management` (or short-lived sub-branches merged back cleanly).
- Use atomic commits with conventional prefixes: `docs:`, `feat:`, `fix:`, `refactor:`, `test:`, `chore:`.
- Verify `git status` and `git diff` before every commit so `.gitignore` covers `*.db`, `.env`, `node_modules/`, `dist/`, `.venv/`, and `.agent-state/`.
