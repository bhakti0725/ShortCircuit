# ShortCircuit — resilient multi-provider LLM gateway

A MERN backend service that sits in front of multiple free-tier LLM APIs
(Groq, Gemini, HuggingFace) and applies real low-level-design patterns —
not decoration — plus a GenAI layer (streaming, prompt versioning, usage
tracking, RAG) on top. Frontend is a terminal/dev-console styled React app.

```
nexusllm/
├── backend/     Express + MongoDB API (the actual gateway)
└── frontend/    Vite + React UI
```

## What's implemented, and where

| Pattern / feature            | File |
|---|---|
| Strategy (provider interface)| `backend/src/providers/LLMProvider.js` + `Groq/Gemini/HFProvider.js` |
| Factory                      | `backend/src/factory/ProviderFactory.js` |
| Circuit breaker              | `backend/src/patterns/CircuitBreaker.js` |
| Token-bucket rate limiter    | `backend/src/patterns/TokenBucketRateLimiter.js` |
| Decorator/middleware chain   | `backend/src/services/MiddlewareChain.js` |
| Cache-aside (Mongo + TTL)    | `backend/src/services/CacheService.js` |
| Prompt templates + versioning| `backend/src/models/PromptTemplate.js`, `controllers/templateController.js` |
| SSE streaming                | `backend/src/controllers/chatController.js` (`/api/chat/stream`) |
| Token usage / cost dashboard | `backend/src/controllers/usageController.js` |
| RAG (chunk/embed/retrieve)   | `backend/src/services/RAGService.js`, `controllers/ragController.js` |
| Live circuit-breaker UI      | `frontend/src/components/SystemStatus.jsx` |

The request pipeline, end to end, for a normal chat message:

```
POST /api/chat/completion
  → rate limit middleware (token bucket, per user)
  → resolve prompt template (optional)
  → MiddlewareChain.runCompletion
      → cache-aside lookup (Mongo, hash of prompt+params)
      → on miss: CircuitBreaker.execute(provider)
          → retry w/ exponential backoff (skipped if breaker is OPEN)
          → on failure: fail over to next provider in ProviderFactory's chain
      → write-through to cache
      → log usage (tokens, estimated cost, latency, cache hit) to Mongo
```

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` and add whichever free API keys you want to use (you don't
need all three — the circuit breaker/failover chain just skips providers
with no key configured):

- **Groq** (recommended, fast + generous free tier): https://console.groq.com/keys
- **Gemini**: https://aistudio.google.com/apikey
- **HuggingFace**: https://huggingface.co/settings/tokens

RAG embeddings need no key: `all-MiniLM-L6-v2` runs inside the backend via
`@huggingface/transformers` (downloaded once, ~23 MB). `backend/.npmrc` skips
onnxruntime's optional CUDA download so installs stay small.

You need a MongoDB instance. Either:
- run one locally (`mongod`), or
- spin up a free MongoDB Atlas cluster and paste the connection string into `MONGO_URI`.

```bash
npm run dev     # nodemon, http://localhost:5000
```

`GET http://localhost:5000/api/health` should return `{ ok: true }` once
Mongo is connected. If it exits with a connection error, that's the DB, not
the app — see the message it prints.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173, proxies /api to :5000
```

Open `http://localhost:5173`. First load gives you an anonymous `userId` in
localStorage — no auth flow is built, this is a single-user demo/portfolio
setup (all usage/rate-limit/cache-key logic is already keyed by userId so
adding real auth later is additive, not a rewrite).

## Trying it out

1. **Chat tab** — pick a model, send a message, watch it stream token-by-token.
   The right-hand panel is a live read of the actual `CircuitBreaker` state
   for each provider (polls `/api/status` every 4s) — trip one by pointing
   at a provider with no key configured, or by killing your network mid-request,
   and you'll see it go `CLOSED → OPEN → HALF_OPEN → CLOSED`.
2. **RAG tab** — upload a `.txt` or `.pdf`, then ask a question grounded in it.
   Answers cite `[1]`, `[2]` etc. back to the retrieved chunks shown below.
3. **Templates tab** — create a prompt template with `{{variables}}`; every
   save creates a new version rather than overwriting.
4. **Usage tab** — token/cost/cache-hit-rate dashboard, updates live as you chat.

## Honest caveats (read before you demo this to anyone)

- **I could not run this against a live MongoDB in the sandbox I built it in**
  (no `mongod` binary available, network is locked to package registries).
  I syntax-checked every file, built the frontend for production successfully,
  and unit-tested the circuit breaker and rate limiter logic in isolation
  (both behave exactly as designed — see the patterns above). But I have not
  personally watched a full request go `frontend → backend → Mongo → Groq → back`
  end to end. Run it locally and if something's off in the wiring (a route,
  a field name), it's most likely to show up there — file an issue with
  yourself, so to speak, and it should be a quick fix given everything else checks out.
- **HuggingFace free inference** can be slow or briefly 503 on cold model
  loads — that's expected, not a bug in this code; the retry layer handles
  the transient case.
- **Cache-aside uses Mongo, not Redis.** I made this call so the whole thing
  runs on infra you already need (Mongo) instead of adding a second service
  just for a demo. `CacheService.js` is a thin, swappable interface if you
  want to move to Redis later.
- **No real auth.** UserId is a random string in localStorage. Fine for a
  portfolio project; don't ship this to real users without adding one.
- **Cost figures on the usage dashboard are rough estimates**, not accurate
  billing — free tiers don't have stable per-token pricing to key off of.

## Why these patterns, briefly

- **Strategy + Factory** are what make "add a fourth provider" a one-file
  change (`FooProvider.js` implementing `LLMProvider`) instead of touching
  every call site.
- **Circuit breaker** is the one that actually earns its "system design
  interview" reputation here — it's not just a try/catch, it tracks state
  over time and stops hammering a provider that's already down, which is
  the entire point of the pattern.
- **Cache-aside** is deliberately explicit (check → miss → fetch → write)
  rather than hidden behind a decorator, because that's the textbook
  definition of the pattern and it's what interviewers are checking for.
- **Token bucket** over fixed-window rate limiting because it allows
  reasonable bursts (a user pasting 3 quick follow-ups) while still
  enforcing a steady long-run rate — closer to what a real API gateway does.
