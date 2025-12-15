# Algorithm AI

A platform that builds AI workflow agents for founders via natural language interviews.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript (Strict Mode)
- **UI:** Tailwind CSS + Shadcn/UI (Zinc Theme)
- **AI Runtime:** Google Gemini 2.0
- **Database:** Supabase (PostgreSQL + Auth)
- **Workflow Engine:** Temporal.io
- **State:** Zustand (client), Supabase (server)
- **Security:** isolated-vm (code sandbox), RLS policies

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Environment Variables

Create a `.env.local` file in the root directory:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Google AI (Gemini)
GOOGLE_GENERATIVE_AI_API_KEY=your-gemini-api-key

# Temporal Configuration (optional for development)
TEMPORAL_ADDRESS=localhost:7233
TEMPORAL_NAMESPACE=default
TEMPORAL_TASK_QUEUE=algorithm-ai-workflows
TEMPORAL_ENCRYPTION_KEY=generate-a-32-byte-key-here

# Security Settings
NODE_ENV=development
LOG_LEVEL=info
```

### 3. Set Up Supabase

1. Create a new project at [Supabase](https://app.supabase.com)
2. Run the database schema in SQL Editor:
   ```bash
   # Copy contents of supabase/schema.sql to SQL Editor and run
   ```
3. Configure OAuth providers (optional):
   - Follow instructions in `supabase/OAUTH_SETUP.md`
   - Enable Google and/or GitHub OAuth

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/
│   ├── auth/
│   │   ├── login/page.tsx      # Login page
│   │   ├── signup/page.tsx     # Signup page
│   │   └── callback/route.ts   # OAuth callback
│   ├── dashboard/
│   │   ├── agents/page.tsx     # Agent list
│   │   ├── agent/[id]/page.tsx # Agent detail
│   │   ├── build/[id]/page.tsx # Workflow builder
│   │   └── new-agent/page.tsx  # Interview canvas
│   └── api/
│       ├── agent/run/route.ts  # Start workflow
│       └── agents/[id]/...     # Agent operations
├── components/
│   ├── auth/                   # Auth components
│   ├── interview/              # Interview UI
│   └── ui/                     # Shadcn UI components
├── lib/
│   ├── auth/                   # Auth middleware
│   ├── integrations/           # Integration handlers
│   ├── sandbox/                # Secure code execution
│   ├── services/               # Supabase services
│   ├── supabase/               # Supabase clients
│   └── utils/                  # Utilities
├── temporal/
│   ├── activities/             # Temporal activities
│   ├── workflows/              # Workflow definitions
│   └── worker.ts               # Worker startup
└── supabase/
    ├── schema.sql              # Database schema
    └── OAUTH_SETUP.md          # OAuth setup guide
```

## Features

### Authentication
- ✅ Email/Password signup and login
- ✅ Google OAuth integration
- ✅ GitHub OAuth integration
- ✅ Session management with Supabase

### Interview Engine
- ✅ Natural language interview flow
- ✅ Real-time manifest extraction
- ✅ Live context panel with animated updates
- ✅ Sign-off card with workflow visualization

### Workflow Engine
- ✅ Temporal.io integration
- ✅ Visual workflow builder
- ✅ Multi-step workflow execution
- ✅ Integration with external services

### Security
- ✅ Row Level Security (RLS) on all tables
- ✅ Secure code sandbox (isolated-vm)
- ✅ SSRF protection for HTTP requests
- ✅ Rate limiting on API routes
- ✅ Encrypted credential storage
- ✅ Test mode gated behind NODE_ENV

## Development

```bash
# Development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test

# Run Temporal worker (separate terminal)
npm run temporal:worker
```

## API Security

All API routes are protected with:

1. **Authentication**: Supabase session validation
2. **Rate Limiting**: 100 requests/minute per IP
3. **Body Size Limits**: 1MB maximum
4. **SSRF Protection**: Blocked internal/private IPs
5. **Code Sandboxing**: isolated-vm for user code

## Database Schema

Key tables (see `supabase/schema.sql` for full schema):

- `profiles` - User profiles (extends auth.users)
- `credentials` - Encrypted integration credentials
- `agents` - Agent definitions and manifests
- `executions` - Workflow execution history
- `conversations` - Interview sessions

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `npm run build` and `npm test`
5. Submit a pull request

## License

MIT
