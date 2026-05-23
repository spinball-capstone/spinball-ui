import { Route, Routes } from "react-router-dom";
import MainPage from "../pages/main/MainPage";
import HistoryPage from "../pages/history/HistoryPage";

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<MainPage />} />
      <Route path="/history" element={<HistoryPage />} />
    </Routes>
  );
}
