# ADIRA

A web app for tracking periods and symptoms. It estimates the next period, shows patterns from what you log, and answers simple health questions with AI.

![ADIRA dashboard](docs/screenshots/dashboard.jpg)

## Try it

**Live site: https://adira-one.vercel.app**

Press **Try demo** on the home page. It opens a private account filled with made-up data, with no sign-up. Demo accounts are temporary. The server sleeps when nobody is using it, so the first try can take about a minute.

## What it does

- **Cycle Tracker:** log periods on a calendar and see the next period, fertile window and cycle phase.
- **Honest estimates:** newer cycles count more, a forgotten period is left out, and cycles that vary get a date range instead of one false exact day.
- **Symptoms:** log mood, pain, sleep and more, several times a day.
- **Insights:** cycle lengths, common symptoms and mood as simple charts.
- **ADIRA Learn:** short articles with sources, labelled as not expert-reviewed.
- **Ask ADIRA:** an AI assistant for general questions. Health logs are never sent to it.
- **Sign-in:** email and password, or Google.

| Home | Cycle Tracker | Insights |
|---|---|---|
| ![Home page](docs/screenshots/home.jpg) | ![Cycle Tracker](docs/screenshots/cycle-tracker.jpg) | ![Insights](docs/screenshots/insights.jpg) |

## Built with

| Part | Tools |
|---|---|
| Website | React 19, React Router, Vite, Tailwind CSS |
| Server | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Sign-in | JWT in an HttpOnly cookie, CSRF tokens, bcrypt, Google OAuth |
| AI | An open model hosted by Groq |
| Tests | Node's built-in test runner with a temporary MongoDB |

## Run it on your computer

You need Node.js 24 and a MongoDB database, such as a free Atlas one.

1. Copy `server/.env.example` to `server/.env` and fill in `MONGO_URI` and `JWT_SECRET`. Google and Groq keys are optional.
2. Start the server:

   ```
   cd server
   npm install
   npm run dev
   ```

3. In a second terminal, start the website:

   ```
   cd client
   npm install
   npm run dev
   ```

4. Open http://localhost:5173

## Tests

Run `npm test` in `server` and again in `client`. The server tests use a temporary database and never touch your own.

## Put it online

[`render.yaml`](render.yaml) runs the website and the server together as one free Render web service. Render asks for the secret keys, so none are stored in this repository. The live website itself is on Vercel: [`client/vercel.json`](client/vercel.json) passes `/api` requests on to Render, so sign-in cookies stay on one address.

## More about the project

- [API.md](API.md): every endpoint
- [ARCHITECTURE.md](ARCHITECTURE.md): how the parts fit together
- [docs/audit-report.md](docs/audit-report.md): a check of every calculation, and the 20 problems it found and fixed

## Please note

ADIRA is a portfolio project. Its estimates are not medical advice, a diagnosis or a method of contraception.
