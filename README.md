# ChatGPT Clone 🤖

A full-stack AI-powered chatbot application inspired by ChatGPT. It allows users to interact with an AI assistant, create conversations, and access their chat history without creating an account.

## 🌐 Live Demo

**[Try the ChatGPT Clone](https://chatgpt-clone-project-demo.vercel.app/)**

## ✨ Features

- AI-powered conversations using Google Gemini API.
- Anonymous chatting without user registration.
- Automatic session management.
- Conversation history stored in a database.
- Persistent conversations across page refreshes.
- Responsive and user-friendly interface.
- Backend API for managing conversations and AI responses.

## 🛠️ Technologies Used

| Frontend | Backend | Database | Deployment |
|---|---|---|---|
| React | Node.js | MySQL | Vercel |
| Vite | Express.js | TiDB Cloud | Render |
| JavaScript | Gemini API | | |


## 🏗️ Application Architecture

```text
React + Vite (Frontend)
         |
         v
Node.js + Express (Backend)
         |
    +----+----+
    |         |
    v         v
Gemini API  TiDB Cloud
```

## 💻 Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/agegnehueob/chatgpt-clone.git
cd chatgpt-clone
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory and configure your database, session, and Gemini API credentials.

Start the backend:

```bash
npm start
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the `frontend` directory:

```env
VITE_API_BASE_URL=http://localhost:3777/api
```

Start the frontend:

```bash
npm run dev
```

Open the local URL provided by Vite in your browser.

## 🔑 Environment Configuration

You need:

- A Google Gemini API key.
- A MySQL database for local development.
- A configured session secret.
- The appropriate database credentials.

Never commit your `.env` files or API credentials to GitHub.

## 🚀 Deployment

- **Frontend:** [Vercel](https://vercel.com/)
- **Backend:** [Render](https://render.com/)
- **Database:** [TiDB Cloud](https://www.pingcap.com/tidb/)

## 👨‍💻 Author

**Agegnehu Eyob**

  Full-Stack | Developer Computer Engineer

[GitHub](https://github.com/agegnehueob)

---

⭐ If you like this project, consider giving it a star!
