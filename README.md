# Word Game — Cognitive Training App

A web-based cognitive training application built with Next.js. Players choose from nine word and memory games organized into three difficulty tiers (C → B → A), with optional AI-assisted word review powered by OpenAI.

---

## Games

| Tier | Game | Description |
|------|------|-------------|
| C (Easiest) | Image Matching | Find the matching emoji from a set of options |
| C | Single-Step Classification | Classify each word as Food or Not Food |
| C | Letter Fluency | Type as many words as possible starting with a given letter |
| B | Category Chain | Type words belonging to a shown category |
| B | Single-Rule Classification | Rapidly tap the correct side for each item |
| B | Delayed Recognition Memory | Memorize a word list, then identify the originals from a mixed set |
| A | Word Chain | Each new word must start with the last letter of the previous word |
| A | Pattern Memory | Memorize and reproduce a symbol sequence |
| A (Hardest) | Dual Task Switch | Classify letters or numbers while the rule switches unpredictably |

---

## Prerequisites

Before you begin, you need to install two things on your computer. If you already have them, you can skip ahead.

### 1. Install Node.js

Node.js is the engine that runs this project.

1. Go to **https://nodejs.org**
2. Click the button that says **"LTS"** (the recommended version)
3. Download and run the installer
4. Follow the on-screen steps (click Next → Next → Install)
5. When finished, open a terminal and verify it worked:
   ```
   node --version
   ```
   You should see a version number like `v22.0.0`.

### 2. Install Git

Git lets you download code from GitHub.

1. Go to **https://git-scm.com/downloads**
2. Download the installer for your operating system
3. Run the installer and keep all default settings
4. Verify it worked:
   ```
   git --version
   ```
   You should see a version number like `git version 2.47.0`.

---

## Step 1 — Download the project

Open a terminal (on Windows: press `Win + R`, type `cmd`, press Enter) and run:

```bash
git clone https://github.com/xiqing1345/word-game.git
```

Then move into the project folder:

```bash
cd word-game
```

---

## Step 2 — Install dependencies

Run this command to download all the packages the project needs:

```bash
npm install
```

This may take a minute. You will see a progress bar in the terminal.

---

## Step 3 — Set up your OpenAI API key (optional)

Some games use AI to review words you type (e.g. checking whether a word belongs to a category). This feature requires an OpenAI API key. **The games still work without it** — AI review will simply be skipped.

If you want AI review enabled:

1. Go to **https://platform.openai.com/api-keys** and create an account if you don't have one
2. Click **"Create new secret key"** and copy the key (it starts with `sk-`)
3. In the `word-game` folder, create a file called **`.env.local`**
4. Open that file with any text editor (Notepad works) and paste this line:

```
OPENAI_API_KEY=sk-your-key-here
```

Replace `sk-your-key-here` with your actual key. Save the file.

> **Note:** Never share this file or commit it to GitHub. It is already listed in `.gitignore` so it will not be uploaded accidentally.

---

## Step 4 — Run the app locally

Start the development server:

```bash
npm run dev
```

You will see output like:

```
▲ Next.js 16.0.0
- Local: http://localhost:3000
```

Open your browser and go to **http://localhost:3000**. The app is now running.

To stop the server, press `Ctrl + C` in the terminal.

---

## Deploy to Vercel (free hosting)

Vercel is a free hosting platform made by the same team that built Next.js. It takes about 5 minutes to deploy.

### Step 1 — Create a Vercel account

Go to **https://vercel.com** and sign up with your GitHub account.

### Step 2 — Import the repository

1. On the Vercel dashboard, click **"Add New → Project"**
2. Find **`word-game`** in the list and click **"Import"**
3. Leave all settings as default — Vercel automatically detects Next.js

### Step 3 — Add your OpenAI API key (optional)

If you want AI review enabled on the live site:

1. Before clicking "Deploy", expand the **"Environment Variables"** section
2. Add a variable:
   - **Name:** `OPENAI_API_KEY`
   - **Value:** your OpenAI key (starts with `sk-`)
3. Click **"Add"**

### Step 4 — Deploy

Click the **"Deploy"** button. Vercel will build and publish the app. After about 1–2 minutes you will get a live URL like:

```
https://word-game-xxxx.vercel.app
```

That's it — your app is live.

---

## Project Structure

```
src/
  app/             # Pages and API routes (Next.js App Router)
  components/      # React UI components
  data/            # Category and word data (JSON)
  lib/             # Game logic, validation, and utilities
```

---

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org) with React 19
- **Language:** TypeScript
- **AI Review:** OpenAI API (optional)
- **Hosting:** Vercel (recommended)
