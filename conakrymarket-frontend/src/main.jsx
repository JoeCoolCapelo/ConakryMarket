import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import TirerPourActualiser from './components/TirerPourActualiser'
import { store } from './store/store'
import { brancherStore } from './services/api'
import { brancherInstallation } from './utils/installation'
import './index.css'

brancherStore(store)
brancherInstallation()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
        <TirerPourActualiser />
        <Toaster position="top-right" />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
)
