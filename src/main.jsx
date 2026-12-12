import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx'
import { ChatProvider } from '../context/ChatContext.jsx'

import './index.css';
import App from './App.jsx';
import { registerServiceWorker } from './lib/registerServiceWorker.js';

registerServiceWorker();

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
  <AuthProvider>
    <ChatProvider>
         <App />
    </ChatProvider>
  </AuthProvider>
  </BrowserRouter>
);
