# StudyFlow: AI-Prompted Study Planner (CSCN16C Final Project)

A study planner with an auto timetable, Pomodoro focus timer, spaced-repetition flashcards,
a study method coach, and Scampi, a talking jazzy shrimp who keeps you motivated.

## How to run

**Option A: with the back end (recommended for the demo)**
1. Install Python 3 from python.org if your computer doesn't have it. Nothing else is needed.
2. Open a terminal in this folder and run:
   ```
   python server.py
   ```
   (On some computers the command is `python3 server.py` or `py server.py`.)
3. Your browser opens at http://localhost:8000. The top bar shows **"Saved to server"**.
4. Press `Ctrl + C` in the terminal to stop the server.

**Option B: no installation (backup)**
Double-click `public/index.html`. Everything works, but data is saved in the browser
(localStorage) instead of on the server. The top bar shows **"Saved in this browser"**.

## Project structure

```
studyflow/
├── server.py            Back end (Python): serves the app + REST API + JSON file storage
├── data/                Created automatically: studyflow.json + 7 days of backups
└── public/              Front end
    ├── index.html       Page structure (HTML)
    ├── css/styles.css   Design: Midnight and Daylight themes (CSS)
    └── js/              Behavior (JavaScript)
        ├── utils.js     Helpers, date functions, icons
        ├── store.js     Data layer: talks to the back end, falls back to localStorage
        ├── logic.js     Timetable scheduler, Leitner flashcards, notes parser, method coach, XP
        ├── timer.js     Pomodoro timer and Do Not Disturb
        ├── music.js     Generated jazz music (Web Audio API) and your own music file
        ├── mascot.js    Scampi the shrimp: drawing, moods, voice, chat
        ├── views.js     Every page of the app
        └── app.js       Button and form handling, sample data, start-up
```

## REST API (server.py)

| Method | Route         | What it does                         |
|--------|---------------|--------------------------------------|
| GET    | `/api/health` | Lets the front end detect the server |
| GET    | `/api/data`   | Returns all saved data (JSON)        |
| PUT    | `/api/data`   | Saves all data (validated first)     |
| POST   | `/api/data`   | Same as PUT (used when the page closes) |

## Languages and tools
- **Front end:** HTML, CSS, JavaScript (no frameworks or libraries)
- **Back end:** Python 3, standard library only (`http.server`, `json`)
- **Storage:** JSON file (no database, as allowed by the project rules)
- **Built with:** Claude (AI), see `prompt_log.md`
