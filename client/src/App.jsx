import { BrowserRouter, Route, Routes } from "react-router-dom";
import FafdaClub from "./FafdaClub.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<FafdaClub />} />
      </Routes>
    </BrowserRouter>
  );
}
