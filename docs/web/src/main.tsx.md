# main.tsx

[Source](../../../web/src/main.tsx) — baseline `76eedd28e87dcbb8f1b7296410ad69e99a35687b`.

Imports StrictMode, createRoot, global index.css and App. createRoot(document.getElementById('root')!) renders App wrapped in StrictMode. Non-null assertion assumes index.html provides root. StrictMode can rerun effects in development; cleanup remains important. No source change or runtime test.
