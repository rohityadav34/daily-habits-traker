import { Routes, Route, Navigate} from 'react-router-dom';
import Habit from './components/Habit.jsx';
import Login from './components/Login.jsx';

// Protected Route component
function ProtectedRoute({ children }) {
  const token = localStorage.getItem('aura_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/habit" replace />} />
      <Route
        path="/habit"
        element={
          <ProtectedRoute>
            <Habit />
          </ProtectedRoute>
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
