"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-4">
          <div className="max-w-md w-full space-y-4 text-center">
            <h2 className="text-2xl font-semibold text-zinc-100">
              Application Error
            </h2>
            <p className="text-zinc-400 text-sm">
              {error.message || "An unexpected error occurred"}
            </p>
            <button
              onClick={reset}
              className="px-4 py-2 bg-zinc-100 text-zinc-900 rounded-md hover:bg-zinc-200"
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}

