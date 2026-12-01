import './style/heroui.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './components/App'
import { AppsProvider, ThemeProvider } from './hooks/index'
import './style/index.less'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <AppsProvider>
        <App />
      </AppsProvider>
    </ThemeProvider>
  </React.StrictMode>,
)
