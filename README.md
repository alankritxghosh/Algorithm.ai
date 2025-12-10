# Algorithm.ai MVP - Phase 1

A platform that builds AI workforce agents for founders via natural language interviews.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript (Strict Mode)
- **UI:** Tailwind CSS + Shadcn/UI (Zinc Theme)
- **AI Runtime:** Vercel AI SDK (`ai/rsc`)
- **State:** Zustand
- **Icons:** Lucide React

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Environment Variables

Create a `.env.local` file in the root directory:

```env
# AI SDK Configuration (choose one)
OPENAI_API_KEY=your_openai_api_key_here
# OR
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

**Note:** Supabase is NOT required for Phase 1. It's only needed when you need to persist data (save interviews, user accounts, etc.).

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/
│   ├── dashboard/
│   │   └── new-agent/
│   │       └── page.tsx          # Main interview canvas
│   ├── layout.tsx                # Root layout
│   ├── page.tsx                  # Home (redirects to dashboard)
│   └── globals.css               # Global styles (Zinc theme)
├── components/
│   ├── interview/
│   │   ├── chat-interface.tsx   # Left panel - Chat UI
│   │   ├── live-manifest.tsx    # Right panel - Live context
│   │   └── sign-off-card.tsx    # Sign-off card (READY_FOR_SIGNOFF)
│   └── ui/                       # Shadcn UI components
└── lib/
    ├── actions/
    │   └── interview.ts          # Server action for AI processing
    ├── store/
    │   └── interview-store.ts    # Zustand store
    ├── types/
    │   └── agent-schema.ts       # Zod schemas & TypeScript types
    └── utils.ts                  # Utility functions
```

## Features (Phase 1)

- ✅ Natural language interview flow
- ✅ Real-time manifest extraction
- ✅ Live context panel with animated updates
- ✅ Sign-off card with workflow visualization placeholder
- ✅ Type-safe implementation (no `any` types)
- ✅ Responsive design (mobile + desktop)

## When is Supabase Required?

**Supabase is NOT required for Phase 1** (Interview Engine). The current implementation uses client-side Zustand store.

**Supabase becomes necessary when you need to:**
- Save interview sessions across page refreshes
- Store user accounts and authentication
- Persist generated agent configurations
- Save workflow definitions
- Enable multi-user collaboration

For Phase 1 MVP, everything works in-memory (client-side state).

## Next Steps

1. Integrate Vercel AI SDK in `src/lib/actions/interview.ts` (replace mock logic)
2. Add Mermaid.js for workflow visualization in sign-off card
3. Implement JD upload functionality (PDF/text parsing)
4. Add error boundaries and loading states
5. Set up Supabase (when persistence is needed)

## Development

```bash
# Development
npm run dev

# Build
npm run build

# Start production server
npm start

# Lint
npm run lint
```

