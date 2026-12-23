import { createContext, useContext } from 'react';

// The toast context and its hook. ToastProvider (ToastProvider.jsx) shows the
// toasts; it has its own file so a file exports only components or only other
// things, which fast refresh needs.
export const ToastContext = createContext();

export function useToast() {
  return useContext(ToastContext);
}
