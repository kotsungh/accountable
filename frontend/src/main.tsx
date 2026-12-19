import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { ApiError } from './api/client';
import { App } from './App';
import { applySavedTheme } from './lib/theme';
import './styles/palette.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './crm/crm.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A refused request won't succeed by asking again. A lost connection might.
      retry: (failures, error) => !(error instanceof ApiError) && failures < 1,
      refetchOnWindowFocus: true,
    },
  },
});

applySavedTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
