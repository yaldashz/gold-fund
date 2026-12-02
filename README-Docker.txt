Gold-Fund Docker starter files

Place these files in your project:
- docker-compose.yml at project root
- backend/Dockerfile and backend/.dockerignore inside backend/
- frontend/Dockerfile and frontend/.dockerignore inside frontend/
- copy .env.example to .env at project root and set your values

IMPORTANT:
1) This setup assumes Django backend/ and a Vite frontend/ on port 5173.
2) Django settings.py must be configured to use PostgreSQL and read the POSTGRES_* variables.
   Set database HOST to "db" inside Docker (not localhost).
3) Add the PostgreSQL driver to backend/requirements.txt:
   psycopg[binary]
4) Check your Python version and change the backend Dockerfile image if your project requires
   a different version.
5) If Vite's API base URL is configured in frontend environment variables, use the correct
   browser-accessible URL, usually http://localhost:8000 for local development.
6) Do not commit .env. Merge the contents of .gitignore.docker-additions into your project's
   existing .gitignore (do not replace your existing .gitignore).

Run from project root:
  docker compose up --build

Then, in another terminal:
  docker compose exec backend python manage.py migrate
  docker compose exec backend python manage.py createsuperuser

Stop:
  docker compose down

Stop and DELETE the PostgreSQL data volume (destructive):
  docker compose down -v
