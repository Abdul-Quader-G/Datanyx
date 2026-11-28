# DATANYX'26 — Team Repo

> **Before building or changing UI, read [DESIGN.md](DESIGN.md).** Tell your AI agent (Claude Code, Antigravity, Codex) to read it too.

## Folders
- `data/raw/` — the dataset the organizers give you (don't edit it, and big files stay out of git; see .gitignore)
- `data/processed/` — cleaned data
- `notebooks/` — EDA and experiments. **Name them `<yourname>_<topic>.ipynb`** so two people never edit the same notebook
- `src/` — reusable code (cleaning, features, model training)
- `app/` — the demo (Streamlit / web app)
- `pitch/` — slides, screenshots, the demo script
- `members/` — scratch space, one folder per person

## Rules for 24 hours with no merge conflicts
1. **Pull before you start, every time:** `git pull --rebase`
2. Only edit files that are yours. Notebooks are the worst for merge conflicts.
3. Commit small and often: `git add . && git commit -m "what you did" && git push`
4. If the push gets rejected: `git pull --rebase`, then `git push` again.
5. Data files over 50MB go in Google Drive, not git. Put the link here.

## Dataset link
(paste here)

## Run the app
```
pip install -r requirements.txt
streamlit run app/app.py
```

## Run the website (NGDT front end)
The presentation website lives in `app/web/` (React + TypeScript + Vite). It runs on mock data shaped like the pipeline's output files.
```
cd app/web
npm install
npm run dev     # http://localhost:5173
```
Team work split: `pitch/NGDT_Team_Split.docx`. Details: `app/web/README.md`.
