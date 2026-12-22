import { createContext, useContext } from 'react';

// The theme context and its hook, kept apart from ThemeProvider
// (ThemeContext.jsx) so that file exports only a component.
export const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
