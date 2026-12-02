# How to Run the Project (CMD)

Follow these steps in **Command Prompt (CMD)** to run the backend (Docker) and the frontend (Node.js).
Replace `<project-folder>` with your project path, for example `C:\dev\buybright`.

---

## Step 0: Check your tools

- Make sure **Docker Desktop** is open and running (wait until it says "running").
- Make sure **Node.js** is installed:

```cmd
docker --version
node --version
```

---

## Step 1: Go to the project folder

```cmd
cd /d <project-folder>
```

---

## Step 2: Start the backend (Terminal 1)

```cmd
docker compose up -d
```

- `-d` runs it in the background.
- Add `--build` if you changed `requirements.txt` or the `Dockerfile`.

Check it's running:

```cmd
docker compose ps
```

Open in your browser to confirm:

- Backend docs: http://localhost:8000/docs

---

## Step 3: Set up the database (first time only)

Create the tables:

```cmd
docker compose exec backend alembic upgrade head
```

Add sample data (settings, catalog + sellers + demo customer, and subscription plans + coupons):

```cmd
docker compose exec backend python -m scripts.seed_settings
docker compose exec backend python -m scripts.seed_catalog
docker compose exec backend python -m scripts.seed_plans
```

Create an admin (if not already created):

```cmd
docker compose exec backend python -m scripts.create_admin
```

See [LOGIN_CREDENTIALS.md](./LOGIN_CREDENTIALS.md) for all seeded Customer, Seller, and Admin login details and promo coupons.

---

## Step 4: Start the frontend (Terminal 2)

Open a second CMD window:

```cmd
cd /d <project-folder>\frontend
npm install(first time only)
npm run dev
```

Open in your browser to confirm:

- Frontend: http://localhost:5173

---

## Step 5: Stop everything

- **Frontend:** press `Ctrl + C` in Terminal 2.
- **Backend:** run `docker compose down` in the project folder.