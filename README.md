# AI Form Architect 🏗️🤖

An end-to-end full-stack application that leverages Large Language Models (LLMs) to dynamically design, generate, and style fully functional React web forms using natural language prompts.

## 🌟 Features

* **Natural Language to UI:** Type a prompt (e.g., *"Create a dark-mode signup form with a phone number field"*) and watch a live React form generate in seconds.
* **Stateful AI Memory:** The backend maintains conversation history, allowing users to iteratively update and tweak the form without starting from scratch.
* **Self-Healing JSON Generation:** Implements a strict validation loop using Draft 7 JSON Schema. If the AI hallucinates bad JSON, the backend automatically intercepts the error and forces the AI to correct it.
* **Dynamic Conditional Logic:** Custom schema parsing allows the AI to conditionally show or hide fields based on user input (e.g., `x-show-when`).
* **AI-Driven Styling:** The LLM generates scoped, custom CSS dynamically to theme the form exactly as requested.
* **Real-Time Schema Diffing:** Visually tracks and displays exactly what fields the AI added (`+`), removed (`-`), or modified (`~`) between versions.
* **1-Click Developer Exports:** Instantly export the raw JSON schema, the complete React component code (with injected CSS), or the equivalent backend cURL command.

## 🛠️ Tech Stack

**Frontend:**
* React 18
* Vite
* React JSON Schema Form (RJSF)
* Axios

**Backend:**
* Python 3.11
* FastAPI & Uvicorn
* Groq API (Llama-3-70b-versatile)
* `jsonschema` (Draft 7 Validation)

**Infrastructure:**
* Docker & Docker Compose

## 🚀 Getting Started

### Prerequisites
* [Docker](https://www.docker.com/) and Docker Compose installed on your machine.
* A free API key from [Groq](https://console.groq.com/).

### Installation

1.  **Clone the repository:**
    ```bash
    git clone [https://github.com/yourusername/ai-form-architect.git](https://github.com/yourusername/ai-form-architect.git)
    cd ai-form-architect
    ```

2.  **Configure Environment Variables:**
    Create a `.env` file inside the `backend/` directory and add your Groq API key:
    ```env
    GROQ_API_KEY=your_actual_api_key_here
    ```

3.  **Start the Application:**
    Use Docker Compose to build and spin up the entire stack:
    ```bash
    docker-compose up --build
    ```

4.  **Access the Application:**
    * **Frontend UI:** [http://localhost:3000](http://localhost:3000)
    * **Backend API Docs (Swagger):** [http://localhost:8080/docs](http://localhost:8080/docs)

## 📂 Project Structure

```text
ai-form-architect/
├── docker-compose.yml       # Infrastructure orchestration
├── backend/
│   ├── Dockerfile           # Python container setup
│   ├── main.py              # FastAPI server & AI logic
│   ├── requirements.txt     # Python dependencies
│   └── .env                 # Environment variables
└── frontend/
    ├── Dockerfile           # Node/Vite container setup
    ├── package.json         # React dependencies
    ├── vite.config.js       # Vite server configuration
    ├── index.html           # HTML entry point
    └── src/
        ├── main.jsx         # React DOM rendering
        └── App.jsx          # Main UI, Schema Parsing & State