"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6 py-12">
      <section className="w-full rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center" role="alert">
        <h1 className="text-xl font-semibold text-rose-950">No se pudo cargar esta página</h1>
        <p className="mt-2 text-sm text-rose-800">Ocurrió un problema temporal. Intenta cargarla de nuevo.</p>
        <button className="mt-5 rounded-lg bg-rose-900 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-900 focus:ring-offset-2" onClick={() => reset()} type="button">
          Intentar de nuevo
        </button>
      </section>
    </main>
  );
}
