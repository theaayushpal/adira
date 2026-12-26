import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-rose-700">404 · Page not found</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-rose-950 sm:text-4xl">Let’s find your way back.</h1>
      <p className="mt-4 text-stone-600">That page isn’t part of this starting shell.</p>
      <Link className="mt-8 rounded-full bg-rose-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-900" to="/">
        Return home
      </Link>
    </section>
  );
}
