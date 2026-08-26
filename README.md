# Multi-Agent RAG System

An advanced, production-ready Retrieval-Augmented Generation (RAG) and Multi-Agent workflow system built using **NestJS**, **LangChain**, **LangGraph**, and **Mikro-ORM** with **PostgreSQL (pgvector)**.

---

## 🛠️ Tech Stack

- **Framework**: [NestJS](https://nestjs.com/) (TypeScript)
- **Orchestration**: [LangChain](https://js.langchain.com/) & [LangGraph JS/TS](https://github.com/langchain-ai/langgraphjs)
- **LLM & Embeddings**: Google Gemini API (`gemini-2.5-flash` and `text-embedding-004`)
- **Database & ORM**: PostgreSQL with `pgvector` extension and [Mikro-ORM](https://mikro-orm.io/)
- **Containerization**: Docker & Docker Compose

---

## 🏗️ Architecture & Workflow

### 1. Ingestion Flow (File Upload)

When a document (Text or PDF) is uploaded via `/rag/upload`:

1.  **Text Extraction**: Text is extracted from the uploaded file (`pdf-parse` is used for PDFs).
2.  **Chunking**: The document text is divided into overlapping chunks of 1000 characters (200 characters overlap).
3.  **Vector Embedding**: Each chunk's text is converted into a 1536-dimensional float vector using Gemini's `text-embedding-004` model.
4.  **Graph Extraction**: Nodes (entities) and Edges (relationships) are extracted from the text chunk using structured LLM outputs.
5.  **Persistence**: The document metadata, text chunks, vector embeddings, and knowledge graph relations are persisted into PostgreSQL tables in the `rag_schema` schema.

---

### 2. Multi-Agent Query Workflow with Semantic Caching (LangGraph)

When a query is received via `/rag/agent/query`:

1.  **Semantic Cache Check**: An embedding is generated for the user's raw query. The system queries the `semantic_cache` table using pgvector's cosine distance operator. If a previous query matches within a similarity distance threshold of `0.05`, the cached answer is returned immediately (a **Semantic Cache Hit**), bypassing graph execution entirely.
2.  **Graph Execution (Cache Miss)**: On a cache miss, the compiled LangGraph state machine is triggered using a **Supervisor-Worker multi-agent topology**:

```mermaid
graph TD
    START((START)) --> Supervisor{Supervisor Agent}

    Supervisor -->|needs document facts| DocWorker[Document Specialist Agent]
    Supervisor -->|needs graph relations| GraphWorker[Graph Specialist Agent]
    Supervisor -->|all facts gathered| Synthesizer[Synthesizer Agent]

    DocWorker -->|save documentContext| Supervisor
    GraphWorker -->|save graphContext| Supervisor

    Synthesizer --> END((END))
```

#### Node Actions:

1.  **Supervisor Node (Router)**: Evaluates current history and context. It routes requests dynamically to:
    - `doc_worker` (if document text chunks are needed).
    - `graph_worker` (if entity relationship facts are needed).
    - `synthesize` (when sufficient context is collected).
2.  **Document Specialist Worker**:
    - Calls the **Query Optimizer** to rewrite the user query for better search matches.
    - Executes **Hybrid Search** combining pgvector distance search and PostgreSQL full-text search merged via Reciprocal Rank Fusion (RRF).
    - Runs **LLM relevance reranking** (relevance scale 0-10) to select the top 3 most relevant passages.
    - Optimizes and saves the result as `documentContext`, returning control to the supervisor.
3.  **Graph Specialist Worker**:
    - Performs Keyword/Entity extraction over the query.
    - Traverses the `knowledge_node` and `knowledge_edge` tables to fetch related paths.
    - Saves the result as `graphContext`, returning control to the supervisor.
4.  **Synthesizer / Responder**:
    - Combines the extracted contexts, resolves any factual differences, and generates the final answer.

---

## 📂 Project Directory Structure

```
├── src/
│   ├── app.controller.ts
│   ├── app.module.ts
│   ├── main.ts
│   │
│   ├── domain/                         # Database Entities & Repositories
│   │   └── document/
│   │       ├── document.entity.ts
│   │       ├── document-chunk.entity.ts
│   │       ├── document-chunk.repository.ts  # Hybrid Search (RRF) Logic
│   │       ├── knowledge-node.entity.ts
│   │       └── knowledge-edge.entity.ts
│   │
│   ├── feature/                        # Core RAG Features
│   │   └── rag/
│   │       ├── rag.module.ts
│   │       ├── rag.controller.ts
│   │       ├── rag.service.ts
│   │       ├── agent.service.ts              # LangGraph Multi-Agent Setup
│   │       ├── query-optimizer.service.ts     # Query Rewriting
│   │       ├── reranker.service.ts            # LLM Reranking
│   │       └── graph.service.ts              # GraphRAG extraction & search
│   │
│   └── infrastructure/
│       └── database/
│           ├── config/
│           │   └── mikro-orm.config.ts
│           ├── migrations/             # Schema Migrations
│           └── types/
│               └── vector.type.ts      # Custom pgvector type wrapper
│
├── Dockerfile                          # Development/Production setups
├── docker-compose.yaml
└── .env
```

---

## ⚡ Setup & Run

### 1. Configure Credentials

Add your Gemini API Key and PostgreSQL configurations to the `.env` file:

```env
GEMINI_API_KEY=your-gemini-api-key
DB_HOST=database
DB_PORT=5432
DB_SCHEMA=rag_schema
DB_USER=postgres
DB_PASSWORD=postgres123
DB_NAME=default_db
FORWARD_DB_PORT=5433
FORWARD_APP_PORT=8002
APP_PORT=8000
```

### 2. Launch the Application

Start all Docker containers (app, postgres-pgvector database, and pgAdmin):

```bash
docker compose up -d --build
```

The NestJS app will compile and watch for modifications automatically, running on host port `8002`.

---

## 🚀 API Documentation

### 1. Ingest File (PDF or TXT)

- **URL**: `/rag/upload`
- **Method**: `POST`
- **Content-Type**: `multipart/form-data`
- **Request Body**:
  - `file`: The PDF or text file to upload.
- **Response**:
  ```json
  {
    "message": "File ingested successfully",
    "documentId": "1",
    "documentUuid": "...",
    "fileName": "example.txt"
  }
  ```

### 2. Multi-Agent Agentic Query

- **URL**: `/rag/agent/query`
- **Method**: `POST`
- **Content-Type**: `application/json`
- **Request Body**:
  ```json
  {
    "query": "Who is John Doe and where does he work?"
  }
  ```
- **Response**:
  ```json
  {
    "answer": "John Doe is a software developer who works at ACME Corp...",
    "steps": [
      "supervisor_route",
      "doc_worker_run",
      "supervisor_route",
      "graph_worker_run",
      "supervisor_route",
      "synthesizer_run"
    ]
  }
  ```
