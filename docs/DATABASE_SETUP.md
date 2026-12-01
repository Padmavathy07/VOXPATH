# Database & Migrations Setup

VOXPATH uses SQLAlchemy 2.0 + Alembic migrations and supports:
1. **SQLite** (default local development fallback: `sqlite:///./voxpath.db`)
2. **PostgreSQL + PostGIS** (recommended for production geospatial queries via `ST_DWithin` / `ST_Distance`)

## Running Migrations

```powershell
cd backend
.\.venv\Scripts\alembic.exe upgrade head
```

## Switching to PostgreSQL + PostGIS

1. Install PostgreSQL drivers in `backend/.venv`:

```powershell
cd backend
.\.venv\Scripts\pip.exe install -r requirements-postgres.txt
```

2. Enable PostGIS in your database:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

3. Set `DATABASE_URL` in `backend/.env`:

```env
DATABASE_URL=postgresql+psycopg2://voxpath:your_password@localhost:5432/voxpath
```

4. Run migrations:

```powershell
.\.venv\Scripts\alembic.exe upgrade head
```

## Demonstration Seed Data

On FastAPI startup (`lifespan` in `app/main.py`), `seed_demo_data()` idempotently seeds:
- Demo User: `user@voxpath.demo` / `VoxUser123!`
- Demo Admin: `admin@voxpath.demo` / `VoxAdmin123!`
- 8 Chennai sample reports marked `is_sample=True` and `source="sample_demo"`, displayed with a `SAMPLE DATA` badge in the UI.
