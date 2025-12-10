# Setup Guide - Algorithm.ai MVP

## ✅ Project Setup Complete

All configuration files have been created. Follow these steps to get started:

### Step 1: Install Dependencies

```bash
npm install
```

This will install:
- Next.js 15 and React
- TypeScript
- Zustand (state management)
- Zod (validation)
- Tailwind CSS + PostCSS
- Radix UI primitives
- Framer Motion
- Lucide React icons
- Vercel AI SDK

### Step 2: Environment Variables

Create a `.env.local` file in the root directory:

```env
# AI SDK - Choose ONE provider
OPENAI_API_KEY=your_openai_api_key_here
# OR
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

**You only need ONE of the above.** The server action will use whichever is available.

### Step 3: Run Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) - it will redirect to `/dashboard/new-agent`.

---

## 🗄️ When is Supabase Required?

### **Supabase is NOT required for Phase 1 (Interview Engine)**

The current implementation uses **client-side Zustand store**, which means:
- ✅ Interview works in-memory during the session
- ✅ No database needed
- ✅ No authentication needed
- ✅ No API setup needed

### **Supabase becomes necessary when you need:**

1. **Persistent Storage**
   - Save interview sessions across page refreshes
   - Store completed interviews
   - Allow users to resume interviews

2. **User Management**
   - User accounts and authentication
   - User profiles and preferences
   - Multi-user support

3. **Agent Management**
   - Save generated agent configurations
   - Store workflow definitions
   - Version control for agents

4. **Collaboration**
   - Share agents with team members
   - Multi-user editing
   - Access control

### **When to Set Up Supabase:**

**Phase 1 (Current):** ❌ Not needed - everything works client-side

**Phase 2+ (Future):** ✅ Required when you add:
- "Save Interview" functionality
- User authentication
- Agent library/workspace
- Team collaboration

---

## 🚀 Next Steps After Setup

### Immediate (Phase 1 Completion):

1. **Integrate Vercel AI SDK**
   - Update `src/lib/actions/interview.ts`
   - Replace mock keyword detection with actual LLM calls
   - Use `streamUI` or `generateText` from `ai/rsc`

2. **Add Mermaid.js Visualization**
   - Install: `npm install mermaid`
   - Render workflow diagram in `sign-off-card.tsx`
   - Generate Mermaid syntax from manifest

3. **JD Upload (Optional)**
   - Add file upload handler
   - Parse PDF/text files
   - Extract initial context

### Future (Requires Supabase):

4. **Add Persistence**
   - Set up Supabase project
   - Create tables for interviews, agents, users
   - Add save/load functionality

5. **Authentication**
   - Supabase Auth
   - Protected routes
   - User sessions

---

## 📁 Project Structure

```
algorithm-ai/
├── src/
│   ├── app/
│   │   ├── dashboard/new-agent/page.tsx  # Main interview page
│   │   ├── layout.tsx                     # Root layout
│   │   ├── page.tsx                       # Home (redirects)
│   │   └── globals.css                    # Zinc theme styles
│   ├── components/
│   │   ├── interview/                     # Interview components
│   │   └── ui/                            # Shadcn UI primitives
│   └── lib/
│       ├── actions/interview.ts            # Server action (AI logic)
│       ├── store/interview-store.ts        # Zustand store
│       ├── types/agent-schema.ts           # Types & Zod schemas
│       └── utils.ts                        # Utilities
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── next.config.js
```

---

## 🐛 Troubleshooting

### TypeScript Errors
- Ensure `tsconfig.json` has correct path aliases
- Run `npm install` to ensure all types are installed

### Tailwind Not Working
- Check `tailwind.config.ts` content paths
- Ensure `globals.css` imports Tailwind directives
- Restart dev server after config changes

### Module Not Found
- Run `npm install` again
- Check `package.json` dependencies
- Clear `.next` folder: `rm -rf .next`

### AI SDK Issues
- Verify API key in `.env.local`
- Check server action is marked with `"use server"`
- Ensure you're using Next.js 15 (App Router)

---

## 📝 Notes

- **No Supabase setup needed yet** - Phase 1 works entirely client-side
- All state is managed by Zustand (in-memory)
- Server actions handle AI processing
- UI is fully responsive (mobile + desktop)

Ready to build! 🚀

