// Implementation Details: TypeScript global declarations for Electron window bridge API.
// Defines window controls and dynamic server connection properties injected via preload context bridge.

export {};

declare global {
  interface Window {
    electronAPI?: {
      apiUrl?: string;
      apiPort?: number;
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
    };
  }
}