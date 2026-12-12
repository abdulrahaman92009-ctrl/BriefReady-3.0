# BriefReady 3.0

BriefReady turns client requests into evidence-backed project briefs. It separates **confirmed requirements**, **unclear requirements**, **vague wording**, and **missing decisions**, then creates clarification questions and an editable brief.

## What's included

- Flask backend with Groq text and vision model configuration retained from the supplied `app.py`.
- Project analysis for pasted text and TXT, MD, EML, PDF, DOCX, PNG, JPG/JPEG and WEBP uploads.
- Evidence-oriented analysis prompt: exact source quotes, no invented commitments, and unknown details kept as “To be confirmed”.
- Separate vague-wording category (e.g. “modern”, “simple”, “ASAP”, “quickly”, “user-friendly”).
- Project history, editable brief, TXT/PDF exports, and AI chat with a larger response budget.
- Browser-native voice dictation for the analyzer and chat input. Browser support and microphone permission are required; Chrome/Edge generally provide the best support.
- Member registration and sign-in, password hashing, account-scoped project history, and administrator-only aggregate analytics.
- Dark/light appearance, responsive layout, animated UI details, reduced-motion support, greeting based on local time, and an original hero illustration.

## Run locally

1. Install Python 3.10 or newer.
2. Create and activate a virtual environment.
3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Set environment variables. Copy `.env.example` to `.env` as a reference, but this app does not automatically load `.env`; set the values in your shell or hosting dashboard.

   **Windows PowerShell** (example):

   ```powershell
   $env:SECRET_KEY="use-a-long-random-secret"
   $env:COOKIE_SECURE="false"
   $env:GROQ_API_KEY="your-groq-api-key"
   $env:GROQ_MODEL="llama-3.3-70b-versatile"
   $env:GROQ_VISION_MODEL="meta-llama/llama-4-scout-17b-16e-instruct"
   $env:ADMIN_EMAIL="admin@example.com"
   $env:ADMIN_SETUP_TOKEN="set-a-long-random-admin-bootstrap-code"
   python app.py
   ```

   **macOS/Linux** (example):

   ```bash
   export SECRET_KEY="use-a-long-random-secret"
   export COOKIE_SECURE="false"
   export GROQ_API_KEY="your-groq-api-key"
   export ADMIN_EMAIL="admin@example.com"
   export ADMIN_SETUP_TOKEN="set-a-long-random-admin-bootstrap-code"
   python app.py
   ```

5. Open `http://127.0.0.1:5000`.
6. Register using the exact `ADMIN_EMAIL` value and enter `ADMIN_SETUP_TOKEN` in the administrator setup-code field to create the first administrator. Other registrations receive the `member` role. Do not share the administrator account.

The app initializes the SQLite schema automatically at startup. The default local database is `data/briefready.sqlite3`.

## Render deployment

- Build command: `pip install -r requirements.txt`
- Start command: `gunicorn app:app --workers 2 --threads 4 --timeout 120`
- Add these environment variables in Render:
  - `SECRET_KEY`: long random secret; keep stable across deploys.
  - `GROQ_API_KEY`: your Groq API key.
  - `GROQ_MODEL`: keep the model currently configured for your Groq account.
  - `GROQ_VISION_MODEL`: vision-capable model enabled for your Groq account.
  - `ADMIN_EMAIL`: email that should have admin role.
  - `ADMIN_SETUP_TOKEN`: separate long random code required when creating that admin account.
  - `COOKIE_SECURE=true`
  - `DB_PATH=/var/data/briefready.sqlite3` (only if you mount a persistent disk at `/var/data`).
- Attach a Render persistent disk mounted at `/var/data` if using the SQLite path above. Without persistent storage, local SQLite data may be lost when the service is recreated or redeployed. For a multi-instance production deployment, use a managed shared database and adapt the database layer; SQLite on a local disk is intended for a single service instance.
- If you registered the email as a normal member before configuring the admin setup code, use a new admin email or promote the account through a controlled database administration process.

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `SECRET_KEY` | Flask session signing secret | Random per process (set this in production) |
| `GROQ_API_KEY` | Groq API credential | Empty; AI calls will fail until configured |
| `GROQ_MODEL` | Text/chat model | `llama-3.3-70b-versatile` |
| `GROQ_VISION_MODEL` | Image-capable model | `meta-llama/llama-4-scout-17b-16e-instruct` |
| `ADMIN_EMAIL` | Email allowed to claim the admin role | Empty |
| `ADMIN_SETUP_TOKEN` | Secret required to create the admin account | Empty (admin registration disabled) |
| `DB_PATH` | SQLite database file | `data/briefready.sqlite3` |
| `COOKIE_SECURE` | Secure-only session cookie | `true` |

## Database notes

The SQLite database contains `projects`, `users`, and `usage_events` tables. Passwords are stored as Werkzeug password hashes, not plaintext. The admin analytics endpoint reports aggregate member, project, analysis, chat and feature-use counts plus recent account metadata. It does not display private project briefs or client request contents.

Existing `projects` rows are retained when the schema is initialized. When a guest creates an account or signs in, projects associated with that browser session are reassigned to the signed-in account. Keep a backup of `data/briefready.sqlite3` before deploying an update to an existing production database.

## Security and privacy notes

- Keep API keys and `SECRET_KEY` in Render environment variables. Never commit them to GitHub or include them in this ZIP.
- Use HTTPS in production; keep `COOKIE_SECURE=true`.
- The app uses CSRF checks on state-changing API requests, HTTP-only/SameSite cookies, basic security response headers, upload size limits, file-extension checks, and owner-scoped project queries.
- Set both `ADMIN_EMAIL` and `ADMIN_SETUP_TOKEN` before registering the administrator. The admin setup code is a bootstrap secret; store it only in environment variables and do not share it. Admin access is role-checked on the server; hiding the admin navigation link is not the security control.
- This is a hackathon-ready foundation, not a security certification or a guarantee that an application cannot be hacked. Before public commercial launch, add email verification, login throttling/rate limiting, account recovery, a formal privacy/retention policy, monitoring, backups, and independent security testing.
- Voice input uses the browser's built-in speech recognition service and depends on browser support and microphone permission. Audio is not uploaded by this app as an audio file; recognized text is inserted into the selected text field and can be edited before submission.

## Project structure

```text
BriefReady-3.0/
├── app.py
├── requirements.txt
├── README.md
├── .env.example
├── data/                  # SQLite database created at runtime
├── templates/
│   └── index.html
└── static/
    ├── css/base.css
    ├── css/upgrade.css
    ├── js/app.js
    └── images/briefready-hero.png
```

## Troubleshooting

- **Groq 401/403/404:** verify the key, model ID, and model access in your Groq account. The defaults above are copied from the supplied backend; model availability can change and is controlled by Groq.
- **Microphone unavailable:** use a supported browser, serve the app over localhost/HTTPS, allow microphone permission, and use the Dictate control.
- **Sign-in does not persist:** ensure `SECRET_KEY` is stable across restarts. For local HTTP testing set `COOKIE_SECURE=false`; use `true` on HTTPS hosting.
- **Projects disappear after deploy:** configure a persistent disk and `DB_PATH`, and back up the SQLite file.
