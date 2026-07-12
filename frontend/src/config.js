// Central place for frontend configuration.
//
// The backend URL can be overridden via a Vite env var (VITE_API_BASE_URL,
// set in a `.env` file - see `.env.example`) so the same build can point at
// a different backend without touching source code. Defaults to the local
// Express dev server used throughout local development.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
