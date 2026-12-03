# CHMSU Student Violation Management System (SVMS)

Web-based Student Violation Management System for **Carlos Hilado Memorial State University (CHMSU) — Talisay (Main) Campus**, Office of Student Affairs and Services (OSAS).

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Recharts, Lucide Icons
- **Backend**: Node.js HTTP API (`server/`), `mysql2`
- **Database**: MySQL / MariaDB (`database/chmsu_svms.sql`)

## End-User Roles
1. **System Administrator** (`admin`) — Full system access, admin/officer user accounts, offenses, sanctions, reports, and all disciplinary workflows.
2. **OSAS Discipline Officer** (`discipline_officer`) — Violation entry/records, incident verification, sanctions, appeals, student directory, and reports.
3. **Student** (`student`) — Self-service Student Portal to view disciplinary records & clearance, submit incident reports, file/track appeals, and read the Student Handbook.

## Setup & Running Locally
1. **Start MySQL / MariaDB** (e.g., MySQL module in XAMPP on port `3306`).
2. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   Update `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in `.env` if needed.
3. **Install dependencies**:
   ```bash
   npm install
   ```
4. **Initialize database**:
   - Automatic: Start the app (`npm run dev`) — `server/mysql-db.ts` automatically creates `chmsu_svms`, tables, and seed data on first run.
   - Manual (optional): Import `database/chmsu_svms.sql` via phpMyAdmin or MySQL Workbench.
5. **Run the development server**:
   ```bash
   npm run dev
   ```

## Default Seed Accounts
- **System Administrator**: `admin` / `admin123` (or `admin@chmsu.edu.ph`)
- **OSAS Discipline Officer**: `officer` / `officer123` (or `officer@chmsu.edu.ph`)
- **Student**: 8-digit Student ID (e.g., `20221048`) / `student123`
