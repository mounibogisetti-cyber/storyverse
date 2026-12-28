# StoryVerse ✨
### Every day, a new story. Every story, a better you.

**StoryVerse** is an AI-powered interactive storytelling and creative writing platform designed to help people become better writers through daily practice, personalized AI feedback, and collaborative storytelling.

Rather than simply generating stories, StoryVerse puts users at the center of the creative process. Users make decisions, write their own chapters, shape storylines, receive constructive feedback, and continuously improve their writing skills.

---

## 🌟 About the Project

StoryVerse transforms creative writing into an interactive learning experience.

Users explore different story genres, participate in multi-chapter journeys, and collaborate with AI to develop original narratives. The AI acts as a writing mentor and creative partner, helping users improve grammar, vocabulary, emotional expression, descriptive writing, creativity, dialogue, and storytelling techniques.

**The core learning cycle:**

`Write → Get Feedback → Understand → Rewrite → Improve → Continue`

The goal is not to let AI write for users, but to help users become confident and independent storytellers.

---

## 🚀 Key Features

### 1. 📖 Daily Story Journey
- Discover new AI-generated story scenarios every day.
- Explore multiple genres and interactive storylines.
- Experience multi-chapter storytelling.
- Make decisions through predefined choices or custom actions.
- Write your own contributions to every chapter.
- Maintain story continuity through persistent character and plot memory.
- Review previous chapters and control your story's ending.

### 2. ✍️ AI Writing Mentor
Get personalized feedback on your writing across nine skill areas:

- Grammar
- Vocabulary
- Sentence Construction
- Clarity and Coherence
- Emotional Expression
- Descriptive Writing
- Creativity and Originality
- Story Structure
- Dialogue Writing

The AI identifies strengths, highlights weak expressions, explains mistakes, and suggests alternative ways to communicate ideas without taking away the writer's original voice.

### 3. 🔍 Sentence-Level Coaching
- Analyze individual sentences.
- Identify grammar issues and repetitive vocabulary.
- Improve unclear or weak expressions.
- Explore alternative sentence structures.
- Accept, reject, or restore suggestions.
- Compare original and improved writing.

### 4. 📝 Writing Studio
A dedicated environment for writing, editing, and organizing creative work.

- Create and manage writing drafts.
- Practice different writing styles.
- Save and revisit your work.
- Improve writing through AI-assisted suggestions.

### 5. 🧠 Creative Thinking Games
Interactive challenges designed to improve imagination, originality, and creative thinking.

- Multiple creative challenges.
- Different difficulty levels.
- Timed exercises and hints.
- XP rewards and personal records.

### 6. 📚 Vocabulary Lab
Build vocabulary and learn to use words more effectively in everyday writing and storytelling.

### 7. 🎯 30-Day Learning Program
A structured learning journey divided into four stages:

- Week 1 – Foundation
- Week 2 – Creative Expression
- Week 3 – Storytelling
- Week 4 – Advanced Creativity

Includes daily exercises, weekly assessments, and personalized progress tracking.

### 8. 📊 Progress & Analytics
Track your writing development through:

- Writing sessions and consistency.
- Vocabulary growth.
- Nine writing-skill metrics.
- Weekly assessment results.
- Learning milestones and achievements.
- Personal writing portfolio.

### 9. ☁️ Authentication & Cloud Synchronization
- Google authentication.
- Email and password authentication.
- Email verification and password reset.
- Firebase-backed user data isolation.
- Optional cloud synchronization.
- Conflict-aware synchronization with merge strategies.
- Local recovery snapshots and JSON backups.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express |
| AI Integration | Google Gemini API |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Data Persistence | localStorage, Firestore |
| Data Visualization | Recharts |
| Build Tool | Vite |
| Code Quality | ESLint, TypeScript |

---

## 🏗️ Architecture Overview

```text
                 STORYVERSE
                     |
          React + TypeScript UI
                     |
        -------------------------
        |           |           |
     Story       Writing      Learning
     Journey     Studio       Modules
        |           |           |
        -------- API Layer ------
                     |
              Express Backend
                     |
          Firebase ID Token Check
                     |
             Verified User
                     |
          AI Usage Quota Check
                     |
             Gemini API
                     |
          Personalized Feedback
                     |
        -------------------------
        |                       |
   Local Storage           Cloud Firestore
        |                       |
   Local Recovery         Secure User Data
```

---

## 🔐 Security & Privacy

StoryVerse incorporates multiple security measures:

- Gemini API credentials remain server-side.
- Protected AI endpoints require Firebase ID token verification.
- Email verification is required for protected user operations.
- Per-user AI request quotas and per-IP rate limits.
- Firestore security rules enforce user-level data isolation.
- Input validation and request-size restrictions.
- Safe HTML sanitization for user-generated content.
- Local recovery snapshots and JSON backup support.

**Important:** Firebase security rules and indexes must be reviewed, tested, and deployed separately. Cloud synchronization requires Firebase configuration and successful end-to-end testing.

---

## ⚙️ Getting Started

### Prerequisites

Make sure you have:

- Node.js (v22 recommended)
- npm or Bun
- A Google Gemini API key
- A Firebase project
- Firebase Authentication and Cloud Firestore configured

### 1. Clone the Repository

```bash
git clone https://github.com/mounibogisetti-cyber/storyverse.git
cd StoryVerse
```

### 2. Install Dependencies

```bash
npm install
```

Or, if using Bun:

```bash
bun install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root.

```env
GEMINI_API_KEY=AIzaSyCzahFbdg_b1qvQ4UHaZKMtR9zdjpFnKss
APP_URL=http://localhost:3000
PORT=3000

FIREBASE_PROJECT_ID=soy-elevator-160cq

AI_PER_MINUTE_LIMIT=12
AI_DAILY_QUOTA=100
AI_IP_MINUTE_LIMIT=30
```

Never commit your `.env` file or expose your Gemini API key in frontend code.

### 4. Configure Firebase

1. Create or select a Firebase project.
2. Enable Google authentication.
3. Enable Email/Password authentication if required.
4. Configure authorized domains.
5. Set up Cloud Firestore.
6. Review and test `firestore.rules`.
7. Review and deploy `firestore.indexes.json` when ready.

Follow the Firebase configuration instructions in the project files.

### 5. Start the Application

Use the start script defined in `package.json`:

```bash
npm start
```

For development, use the development script configured in `package.json`.

Open the local application URL displayed by your server.

---

## 📁 Project Structure

```text
StoryVerse/
│
├── src/
│   ├── components/
│   ├── contexts/
│   ├── data/
│   ├── services/
│   ├── utils/
│   ├── App.tsx
│   └── index.css
│
├── public/
├── server.ts
├── firestore.rules
├── firestore.indexes.json
├── firebase-blueprint.json
├── security_spec.md
├── .env.example
├── package.json
└── README.md
```

*The structure above is a high-level overview. Actual folders and filenames may differ depending on the current repository.*

---

## 🧪 Testing & Verification

The project has undergone reported technical checks, including:

- TypeScript compilation.
- Vite production build.
- ESLint checks.
- Firestore security rules linting.
- Dependency vulnerability audit.
- Production server startup verification.
- API authentication and request validation checks.
- Bundle secret scanning.
- Static asset and SPA route checks.

Real-browser authentication, two-device synchronization, Firestore emulator testing, and physical mobile accessibility testing remain important final validation steps.

---

## 🗺️ Future Improvements

- Expanded personalized writing recommendations.
- More interactive storytelling genres and scenarios.
- Advanced writing analytics.
- Community storytelling and collaborative challenges.
- More detailed learning paths.
- Improved mobile experience.
- Scalable cloud infrastructure and shared rate limiting.

---

## 🎯 Project Vision

StoryVerse aims to make creative writing more accessible, engaging, and rewarding.

It is built around one simple belief:

**AI should not replace human creativity. It should help people discover and develop it.**

---

## 👩‍💻 Author

**Mouni**  
Computer Science & Engineering Student

GitHub:https://github.com/mounibogisetti-cyber/

---

## ⭐ Support

If you find StoryVerse interesting, consider giving this repository a ⭐ on GitHub!

**Every day, a new story. Every story, a better you.** 💜
