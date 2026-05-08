# Roshine Runner Game

A small HTML Canvas runner game with FastAPI + MongoDB event tracking and a lightweight analytics dashboard.

## Features

- 3-lane runner gameplay
- Keyboard and mobile swipe controls
- Jump, slide, coins, obstacles, score, game over, revive
- Frontend event tracker with graceful offline fallback
- FastAPI `/track` endpoint
- MongoDB event storage
- Dashboard summary cards and event chart

## Project Structure

```txt
frontend/   Canvas game
backend/    FastAPI analytics API
dashboard/  Analytics UI
```

## Run Frontend

Open `frontend/index.html` in a browser.

For a cleaner local server:

```bash
python3 -m http.server 5500 -d frontend
```

Then open `http://localhost:5500`.

## Run Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
```

Backend runs at `http://localhost:8017`.

Check MongoDB connection:

```txt
http://localhost:8017/health/mongo
```

## MongoDB

Default connection in `backend/.env.example`:

```env
MONGO_URI=mongodb://localhost:27017
DB_NAME=roshine_game
```

Make sure MongoDB is running locally, or replace `MONGO_URI` with your MongoDB Atlas URI.

## Dashboard

Open `dashboard/index.html` after the backend is running.

## Event Names

- `game_loaded`
- `game_started`
- `lane_changed`
- `player_jumped`
- `player_slid`
- `coin_collected`
- `obstacle_hit`
- `game_over`
- `revive_clicked`
- `revive_used`
- `restart_clicked`
