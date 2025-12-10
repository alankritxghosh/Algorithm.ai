export default function Loading() {
  return (
    <div className="h-screen flex items-center justify-center bg-zinc-950">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-zinc-700 border-t-zinc-100 rounded-full animate-spin mx-auto mb-4" />
        <p className="text-zinc-400 text-sm">Loading...</p>
      </div>
    </div>
  );
}

