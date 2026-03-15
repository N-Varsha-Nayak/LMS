# LMS Website

Professional Learning Management System built with:

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express
- Database: Aiven MySQL
- Deployment target: Vercel

## Features

- Student registration, login, logout, and cookie-based auth sessions
- Protected dashboard with course cards
- Course enrollment
- Course details with lesson roadmap
- Embedded YouTube video lessons
- Ordered lesson unlocking
- Lesson completion tracking and progress percentages

## Local Run

1. Confirm `backend/.env` contains the database and JWT settings.
2. Run the schema and seed script:

   ```powershell
   npm --prefix backend run db:setup
   ```

3. Start the backend:

   ```powershell
   npm --prefix backend start
   ```

4. Open:

   ```text
   http://localhost:4000
   ```

## Vercel Deployment

Deploy the repository to Vercel and add these environment variables in the Vercel project settings:

- `JWT_SECRET`
- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `DB_SSL`

Optional:

- `FRONTEND_ORIGIN`

The repository already includes [vercel.json](vercel.json) for routing API requests to the backend function and serving static frontend files.

## Important Note

If the database already contains older LMS tables, the setup script now migrates the schema forward before seeding the default courses and lessons.