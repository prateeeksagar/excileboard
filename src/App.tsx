import './App.css'
import { BrowserRouter, Route, Routes } from 'react-router'
import { lazy } from 'react';
import Home from './pages/Home';

const WhiteboardPage = lazy(() => import("./modules/excileboard/ExcileBoard"));

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<Home />}
        />
        <Route
          path="/board/:id"
          element={<WhiteboardPage />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
