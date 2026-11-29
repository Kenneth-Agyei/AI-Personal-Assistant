import Link from 'next/link';
import React from 'react';
import { Card } from '@/components/ui/primitives';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
          K
        </div>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">404</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Page not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The requested Kenny AI route does not exist or has moved.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Go to Command Center
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Sign in
            </Link>
          </div>
        </Card>
      </div>
    </main>
  );
}
