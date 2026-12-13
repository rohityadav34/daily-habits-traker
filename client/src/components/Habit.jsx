import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Trash2,
  Menu,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Flame,
  AlertTriangle,
  Loader2,
  Calendar,
  Smartphone,
  ShieldAlert,
  CheckCircle2,
  Edit2,
  Clock,
  Bell,
  MessageCircle,
  BellRing,
} from 'lucide-react';

const API_BASE = 'http://localhost:5305/api';

// --- Utility Functions ---

const formatDateString = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy}`;
};

const getOffsetDateString = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatDateString(d);
};

const parseLocalDate = (dateStr) => {
  const parts = dateStr.split('-');
  return new Date(
    parseInt(parts[2], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[0], 10)
  );
};

const formatTime12Hr = (timeStr) => {
  if (!timeStr || !timeStr.includes(':')) return '';
  const [hStr, mStr] = timeStr.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr} ${ampm}`;
};

const getMonday = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday;
};

const getWeekDays = (monday) => {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(monday);
    nextDay.setDate(monday.getDate() + i);
    days.push(nextDay);
  }
  return days;
};

const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// --- Streak & Stat Calculation ---

const calculateStreak = (history = {}) => {
  const completedDates = Object.keys(history)
    .filter((date) => history[date] === true)
    .map((dateStr) => parseLocalDate(dateStr))
    .sort((a, b) => a - b);

  if (completedDates.length === 0) {
    return { currentStreak: 0, maxStreak: 0 };
  }

  let maxStreak = 0;
  let currentAccumulator = 0;
  let previousDate = null;

  for (let i = 0; i < completedDates.length; i++) {
    const currentDate = completedDates[i];
    if (previousDate === null) {
      currentAccumulator = 1;
    } else {
      const diffTime = currentDate - previousDate;
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        currentAccumulator++;
      } else if (diffDays > 1) {
        if (currentAccumulator > maxStreak) {
          maxStreak = currentAccumulator;
        }
        currentAccumulator = 1;
      }
    }
    previousDate = currentDate;
  }

  if (currentAccumulator > maxStreak) {
    maxStreak = currentAccumulator;
  }

  let currentStreak = 0;
  const todayStr = formatDateString(new Date());
  const yesterdayStr = getOffsetDateString(-1);

  const hasCompletedToday = history[todayStr] === true;
  const hasCompletedYesterday = history[yesterdayStr] === true;

  if (hasCompletedToday || hasCompletedYesterday) {
    let checkDate = new Date();
    if (!hasCompletedToday) {
      checkDate.setDate(checkDate.getDate() - 1);
    }
    while (true) {
      const checkStr = formatDateString(checkDate);
      if (history[checkStr] === true) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  return { currentStreak, maxStreak };
};

const calculateCompletionRate = (habit) => {
  const createdDate = parseLocalDate(habit.createdAt || formatDateString(new Date()));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalDays = Math.max(
    1,
    Math.round((today - createdDate) / (1000 * 60 * 60 * 24)) + 1
  );

  const completedDays = Object.values(habit.history || {}).filter(
    (value) => value === true
  ).length;

  return Math.round((completedDays / totalDays) * 100);
};

export default function Habit() {
  const navigate = useNavigate();

  // Current logged in user
  const [currentUser] = useState(() => {
    try {
      const u = localStorage.getItem('aura_user');
      return u ? JSON.parse(u) : { mobile: '' };
    } catch (e) {
      return { mobile: '' };
    }
  });

  const storageKey = `aurahabits_data_${currentUser?.mobile || 'guest'}`;

  const [habits, setHabits] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  const [loadingHabits, setLoadingHabits] = useState(true);
  const [savingHabit, setSavingHabit] = useState(false);
  const [currentWeekStart, setCurrentWeekStart] = useState(() => getMonday(new Date()));
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isAlertsModalOpen, setIsAlertsModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const seenNotifIdsRef = useRef(new Set());

  // Form states (including Start Time, End Time, WhatsApp Notify)
  const [editHabitId, setEditHabitId] = useState(null);
  const [habitName, setHabitName] = useState('');
  const [habitDesc, setHabitDesc] = useState('');
  const [habitColor, setHabitColor] = useState('purple');
  const [habitStartTime, setHabitStartTime] = useState('');
  const [habitEndTime, setHabitEndTime] = useState('');
  const [habitWhatsappNotify, setHabitWhatsappNotify] = useState(true);

  // Canvas Confetti
  const canvasRef = useRef(null);
  const confettiActiveRef = useRef(false);
  const confettiParticlesRef = useRef([]);

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const clearAuthAndRedirect = useCallback(() => {
    localStorage.removeItem('aura_token');
    localStorage.removeItem('aura_user');
    navigate('/login', { replace: true });
  }, [navigate]);

  // Verify session & load habits from backend on mount
  const fetchDashboardData = useCallback(async () => {
    const token = localStorage.getItem('aura_token');
    if (!token) {
      clearAuthAndRedirect();
      return;
    }

    try {
      // 1. Verify active session
      const meRes = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (meRes.status === 401 || meRes.status === 403) {
        clearAuthAndRedirect();
        return;
      }

      // 2. Load user's habits + recent WhatsApp alerts
      const res = await fetch(`${API_BASE}/habits`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setHabits(data.habits || []);
        localStorage.setItem(storageKey, JSON.stringify(data.habits || []));
        if (Array.isArray(data.notifications)) {
          data.notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
          setNotifications(data.notifications);
        }
      }
    } catch (err) {
      // Keep local cache if server temporarily unreachable
    } finally {
      setLoadingHabits(false);
    }
  }, [clearAuthAndRedirect, storageKey]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Poll backend notifications every 20 seconds to surface live 5-min WhatsApp alerts
  useEffect(() => {
    const interval = setInterval(async () => {
      const token = localStorage.getItem('aura_token');
      if (!token) return;
      try {
        const res = await fetch(`${API_BASE}/habits/notifications`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.success && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
          data.notifications.forEach((n) => {
            if (!seenNotifIdsRef.current.has(n.id)) {
              seenNotifIdsRef.current.add(n.id);
              if (n.type === 'habit_reminder') {
                addToast('WhatsApp 5-min Reminder Sent!', 'whatsapp');
              }
            }
          });
        }
      } catch (e) {
        // Ignore transient poll failure
      }
    }, 20000);

    return () => clearInterval(interval);
  }, [addToast]);

  // Save cache locally
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(habits));
  }, [habits, storageKey]);

  useEffect(() => {
    if (window.innerWidth >= 1024) {
      setIsSidebarOpen(true);
    }
  }, []);

  // --- Confetti Animation ---
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);
    handleResize();

    const colors = ['#6366f1', '#a855f7', '#ec4899', '#10b981', '#3b82f6', '#f59e0b'];

    class ConfettiParticle {
      constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * -canvas.height - 20;
        this.size = Math.random() * 8 + 4;
        this.color = colors[Math.floor(Math.random() * colors.length)];
        this.speed = Math.random() * 4 + 3;
        this.angle = Math.random() * 360;
        this.spin = Math.random() * 4 - 2;
        this.wind = Math.random() * 2 - 1;
      }
      update() {
        this.y += this.speed;
        this.x += this.wind;
        this.angle += this.spin;
      }
      draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate((this.angle * Math.PI) / 180);
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
      }
    }

    const animate = () => {
      if (!confettiActiveRef.current && confettiParticlesRef.current.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      confettiParticlesRef.current.forEach((particle, idx) => {
        particle.update();
        particle.draw();
        if (particle.y > canvas.height) {
          confettiParticlesRef.current.splice(idx, 1);
        }
      });

      if (confettiActiveRef.current && confettiParticlesRef.current.length < 150) {
        for (let i = 0; i < 5; i++) {
          confettiParticlesRef.current.push(new ConfettiParticle());
        }
      }
      requestAnimationFrame(animate);
    };

    const runLoop = requestAnimationFrame(animate);
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(runLoop);
    };
  }, []);

  const triggerConfetti = () => {
    confettiActiveRef.current = true;
    setTimeout(() => {
      confettiActiveRef.current = false;
    }, 2500);
  };

  // --- Calendar Week Navigation ---
  const weekDays = getWeekDays(currentWeekStart);
  const todayStr = formatDateString(new Date());

  const handlePrevWeek = () => {
    const prev = new Date(currentWeekStart);
    prev.setDate(prev.getDate() - 7);
    setCurrentWeekStart(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(currentWeekStart);
    next.setDate(next.getDate() + 7);
    setCurrentWeekStart(next);
  };

  const handleGoToday = () => {
    setCurrentWeekStart(getMonday(new Date()));
  };

  // --- Habit CRUD Handlers (Synced with Backend) ---
  const handleOpenAddModal = () => {
    setEditHabitId(null);
    setHabitName('');
    setHabitDesc('');
    setHabitColor('purple');
    setHabitStartTime('');
    setHabitEndTime('');
    setHabitWhatsappNotify(true);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (habit) => {
    setEditHabitId(habit.id);
    setHabitName(habit.name);
    setHabitDesc(habit.desc || '');
    setHabitColor(habit.color || 'purple');
    setHabitStartTime(habit.startTime || '');
    setHabitEndTime(habit.endTime || '');
    setHabitWhatsappNotify(habit.whatsappNotify !== false);
    setIsModalOpen(true);
  };

  const handleDeleteHabit = async (habitId) => {
    const token = localStorage.getItem('aura_token');
    try {
      const res = await fetch(`${API_BASE}/habits/${habitId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setHabits((prev) => prev.filter((h) => h.id !== habitId));
        addToast('Habit deleted.', 'error');
      } else {
        addToast(data.message || 'Failed to delete habit.', 'error');
      }
    } catch (err) {
      addToast('Cannot connect to server.', 'error');
    }
  };

  const handleSubmitHabit = async (e) => {
    e.preventDefault();

    if (!habitName.trim()) {
      addToast('Please enter a habit name.', 'error');
      return;
    }

    if (habitEndTime && !habitStartTime) {
      addToast('Please select a start time along with end time.', 'error');
      return;
    }

    if (habitStartTime && habitEndTime && habitEndTime <= habitStartTime) {
      addToast('End time must be after start time.', 'error');
      return;
    }

    const token = localStorage.getItem('aura_token');
    setSavingHabit(true);

    const payload = {
      name: habitName.trim(),
      desc: habitDesc.trim(),
      color: habitColor,
      startTime: habitStartTime,
      endTime: habitEndTime,
      whatsappNotify: habitStartTime ? habitWhatsappNotify : false,
    };

    try {
      if (editHabitId) {
        const res = await fetch(`${API_BASE}/habits/${editHabitId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data.success && data.habit) {
          setHabits((prev) =>
            prev.map((h) => (h.id === editHabitId ? data.habit : h))
          );
          addToast('Habit updated successfully.');
          setIsModalOpen(false);
        } else {
          addToast(data.message || 'Failed to update habit.', 'error');
        }
      } else {
        const res = await fetch(`${API_BASE}/habits`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data.success && data.habit) {
          setHabits((prev) => [data.habit, ...prev]);
          addToast(
            data.habit.startTime && data.habit.whatsappNotify
              ? 'Habit created! WhatsApp reminder set for 5 min before start.'
              : 'Habit created successfully.'
          );
          setIsModalOpen(false);
        } else {
          addToast(data.message || 'Failed to create habit.', 'error');
        }
      }
    } catch (err) {
      addToast('Cannot connect to server.', 'error');
    } finally {
      setSavingHabit(false);
    }
  };

  const toggleHabitDate = async (habitId, dateStr) => {
    const token = localStorage.getItem('aura_token');

    // Optimistic UI update
    const previousHabits = habits;
    setHabits((prev) =>
      prev.map((habit) => {
        if (habit.id === habitId) {
          const wasChecked = habit.history?.[dateStr] === true;
          return {
            ...habit,
            history: {
              ...(habit.history || {}),
              [dateStr]: !wasChecked,
            },
          };
        }
        return habit;
      })
    );

    try {
      const res = await fetch(`${API_BASE}/habits/${habitId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dateStr }),
      });
      const data = await res.json();
      if (data.success && data.habit) {
        setHabits((prev) => {
          const updated = prev.map((h) => (h.id === habitId ? data.habit : h));
          if (data.habit.history?.[dateStr] === true) {
            const allDone = updated.length > 0 && updated.every((h) => h.history?.[dateStr] === true);
            if (allDone) {
              triggerConfetti();
              addToast('Awesome! All habits completed today!');
            } else {
              addToast('Marked complete!');
            }
          }
          return updated;
        });
      } else {
        setHabits(previousHabits);
      }
    } catch (err) {
      setHabits(previousHabits);
      addToast('Cannot connect to server.', 'error');
    }
  };

  const handleTestWhatsAppReminder = async (habitId) => {
    const token = localStorage.getItem('aura_token');
    try {
      const res = await fetch(`${API_BASE}/habits/${habitId}/remind`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.notifications)) {
          data.notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
          setNotifications(data.notifications);
        }
        addToast('WhatsApp reminder sent to your number!', 'whatsapp');
      } else {
        addToast(data.message || 'Failed to send WhatsApp reminder.', 'error');
      }
    } catch (err) {
      addToast('Cannot connect to server.', 'error');
    }
  };

  // --- Auth Handlers: Logout & Delete User Permanently ---
  const handleLogoutConfirm = async () => {
    setLogoutLoading(true);
    const token = localStorage.getItem('aura_token');
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (e) {
      // Proceed with local logout even if offline
    } finally {
      setLogoutLoading(false);
      setIsLogoutModalOpen(false);
      localStorage.removeItem('aura_token');
      localStorage.removeItem('aura_user');
      navigate('/login', { replace: true });
    }
  };

  const handlePermanentDeleteAccount = async () => {
    setDeleteLoading(true);
    const token = localStorage.getItem('aura_token');

    try {
      const res = await fetch(`${API_BASE}/auth/delete-account`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();

      if (data.success) {
        localStorage.removeItem(storageKey);
        localStorage.removeItem('aura_token');
        localStorage.removeItem('aura_user');
        setIsDeleteModalOpen(false);
        addToast('Account and all habits permanently deleted.', 'error');
        setTimeout(() => {
          navigate('/login', { replace: true });
        }, 800);
      } else {
        addToast(data.message || 'Failed to delete account.', 'error');
      }
    } catch (err) {
      addToast('Cannot connect to server.', 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  // --- Statistics Calculation ---
  const totalHabitsCount = habits.length;
  const bestStreakOverall =
    habits.length > 0
      ? Math.max(...habits.map((h) => calculateStreak(h.history).maxStreak), 0)
      : 0;

  const completedTodayCount = habits.filter((h) => h.history?.[todayStr] === true).length;
  const totalPossibleChecks = habits.length * 7;
  let actualChecks = 0;

  habits.forEach((habit) => {
    weekDays.forEach((day) => {
      const dateStr = formatDateString(day);
      if (habit.history?.[dateStr] === true) actualChecks++;
    });
  });

  const weeklyPct =
    totalPossibleChecks > 0 ? Math.round((actualChecks / totalPossibleChecks) * 100) : 0;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (weeklyPct / 100) * circumference;

  return (
    <div className="min-h-screen w-full bg-[#f4f5f8] flex flex-col items-center justify-center p-0 sm:p-3 md:p-6 lg:p-8 font-sans">
      {/* App Main Shell */}
      <div className="flex w-full h-screen sm:h-[95vh] lg:max-h-[920px] lg:max-w-[1440px] overflow-hidden relative bg-[#FAFAF8] border border-slate-200/80 rounded-none sm:rounded-3xl shadow-2xl">
        {/* MOBILE SIDEBAR OVERLAY BACKDROP */}
        {isSidebarOpen && (
          <div
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-30 lg:hidden"
          />
        )}

        {/* ================= SIDEBAR ================= */}
        <aside
          className={`
            fixed lg:static top-0 bottom-0 left-0 z-40
            h-full
            border-r border-slate-200/80
            bg-white
            p-5 lg:p-6
            flex flex-col
            justify-between
            gap-6
            overflow-y-auto
            shrink-0
            transition-all duration-300 ease-in-out
            w-[280px] sm:w-[310px]
            ${
              isSidebarOpen
                ? 'translate-x-0 shadow-2xl lg:shadow-none'
                : '-translate-x-full lg:hidden pointer-events-none'
            }
          `}
        >
          {/* Top Brand & User Info */}
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex justify-center items-center shadow-lg shadow-indigo-600/30 text-white">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-slate-800 tracking-tight leading-tight">
                    Aura Habit
                  </h1>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1 mt-0.5">
                    <MessageCircle size={10} /> WhatsApp Ready
                  </span>
                </div>
              </div>

              <button
                onClick={() => setIsSidebarOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 lg:hidden"
              >
                <X size={20} />
              </button>
            </div>

            {/* User Profile Badge */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                  <Smartphone size={16} />
                </div>
                <div className="overflow-hidden">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Verified Number
                  </p>
                  <p className="text-xs font-extrabold text-slate-800 truncate">
                    +91 {currentUser?.mobile || '----------'}
                  </p>
                </div>
              </div>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </div>

            {/* Weekly Radial Progress */}
            <div className="bg-gradient-to-b from-indigo-50/50 to-white border border-indigo-100/70 rounded-2xl p-4 flex flex-col items-center">
              <span className="text-xs font-bold text-indigo-950 uppercase tracking-wider self-start mb-2">
                Weekly Progress
              </span>
              <div className="relative flex justify-center items-center my-1">
                <svg className="w-[110px] h-[110px]">
                  <circle
                    stroke="#e2e8f0"
                    strokeWidth="8"
                    fill="transparent"
                    r={radius}
                    cx="55"
                    cy="55"
                  />
                  <circle
                    stroke="url(#progress-gradient)"
                    strokeWidth="8"
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    r={radius}
                    cx="55"
                    cy="55"
                    className="transition-all duration-700 ease-out -rotate-90 origin-[55px_55px]"
                  />
                  <defs>
                    <linearGradient id="progress-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4f46e5" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-slate-800 tracking-tight">
                    {weeklyPct}%
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                    Completed
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 w-full border-t border-slate-100 pt-3 text-center mt-2">
                <div>
                  <span className="block text-base font-bold text-slate-800">{totalHabitsCount}</span>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Total</span>
                </div>
                <div className="border-l border-slate-100">
                  <span className="block text-base font-bold text-slate-800">{bestStreakOverall}d</span>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Streak</span>
                </div>
              </div>
            </div>

            {/* Quick Stat Pills */}
            <div className="flex gap-2">
              <div className="flex-1 bg-amber-50 border border-amber-200/70 rounded-xl p-2.5 flex items-center gap-2">
                <Flame size={20} className="text-amber-500 shrink-0" />
                <div>
                  <p className="text-[10px] font-bold text-amber-800 uppercase">Streak</p>
                  <p className="text-xs font-black text-amber-950">{bestStreakOverall} Days</p>
                </div>
              </div>
              <div className="flex-1 bg-emerald-50 border border-emerald-200/70 rounded-xl p-2.5 flex items-center gap-2">
                <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                <div>
                  <p className="text-[10px] font-bold text-emerald-800 uppercase">Today</p>
                  <p className="text-xs font-black text-emerald-950">
                    {completedTodayCount}/{totalHabitsCount}
                  </p>
                </div>
              </div>
            </div>

            {/* WhatsApp Alerts Button */}
            <button
              onClick={() => setIsAlertsModalOpen(true)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 hover:bg-emerald-100/70 font-bold text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <MessageCircle size={15} className="text-emerald-600" />
                WhatsApp Alerts Log
              </span>
              <span className="bg-emerald-600 text-white px-2 py-0.5 rounded-full text-[10px]">
                {notifications.length}
              </span>
            </button>
          </div>

          {/* Bottom Actions: Logout & Permanent Delete */}
          <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
            <button
              onClick={() => setIsLogoutModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-slate-700 hover:bg-slate-100 font-bold text-xs transition-colors cursor-pointer"
            >
              <LogOut size={16} className="text-slate-500" />
              <span>Logout Account</span>
            </button>

            <button
              onClick={() => setIsDeleteModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs transition-colors cursor-pointer"
            >
              <Trash2 size={16} className="text-rose-500" />
              <span>Delete User Permanently</span>
            </button>
          </div>
        </aside>

        {/* ================= MAIN DASHBOARD CONTENT ================= */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-[#FAFAF8]">
          {/* Header */}
          <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm transition-all cursor-pointer"
                title="Menu"
              >
                <Menu size={20} />
              </button>

              <div>
                <h1 className="text-lg sm:text-2xl font-extrabold text-slate-800 tracking-tight leading-tight">
                  Habit Tracker
                </h1>
                <p className="text-[11px] sm:text-xs font-medium text-slate-400">
                  {MONTHS_LONG[new Date().getMonth()]} {new Date().getDate()}, {new Date().getFullYear()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsAlertsModalOpen(true)}
                className="p-2 sm:p-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-all cursor-pointer relative"
                title="WhatsApp Notifications"
              >
                <Bell size={18} />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>

              <button
                onClick={handleOpenAddModal}
                className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-600/25 hover:bg-indigo-700 transition-all cursor-pointer"
              >
                <Plus size={16} strokeWidth={3} />
                <span className="hidden sm:inline">Naya Habit Jodo</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </header>

          {/* Main Body */}
          <div className="p-3 sm:p-5 lg:p-7 flex flex-col gap-5">
            {/* Week navigation control bar */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row justify-between items-center gap-3">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-indigo-600" />
                <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                  Weekly Schedule ({weekDays[0].getDate()}{' '}
                  {MONTHS_LONG[weekDays[0].getMonth()].slice(0, 3)} - {weekDays[6].getDate()}{' '}
                  {MONTHS_LONG[weekDays[6].getMonth()].slice(0, 3)})
                </span>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  onClick={handlePrevWeek}
                  className="p-1.5 sm:p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Previous Week"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={handleGoToday}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Today
                </button>
                <button
                  onClick={handleNextWeek}
                  className="p-1.5 sm:p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Next Week"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Tracker Sheet / Habit List */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[740px] p-4 sm:p-5">
                  {/* Table Headers */}
                  <div className="grid grid-cols-[2.4fr_repeat(7,minmax(42px,1fr))_96px] gap-2.5 pb-3 border-b border-slate-100 items-center text-center">
                    <div className="text-left text-xs font-bold text-slate-400 uppercase tracking-wider pl-2">
                      Habit &amp; Time Slot
                    </div>
                    {weekDays.map((day, idx) => {
                      const isToday = formatDateString(day) === todayStr;
                      return (
                        <div key={idx} className="flex flex-col items-center">
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              isToday ? 'text-indigo-600' : 'text-slate-400'
                            }`}
                          >
                            {WEEKDAYS_SHORT[idx]}
                          </span>
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold mt-1 ${
                              isToday
                                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                : 'text-slate-600'
                            }`}
                          >
                            {day.getDate()}
                          </span>
                        </div>
                      );
                    })}
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Action
                    </div>
                  </div>

                  {/* Loading State */}
                  {loadingHabits ? (
                    <div className="py-14 flex items-center justify-center gap-2 text-slate-400 text-sm font-semibold">
                      <Loader2 size={20} className="animate-spin text-indigo-600" />
                      <span>Loading your habits...</span>
                    </div>
                  ) : habits.length === 0 ? (
                    <div className="py-14 text-center flex flex-col items-center justify-center">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                        <Sparkles size={28} />
                      </div>
                      <h3 className="font-bold text-slate-800 text-base mb-1">
                        No habits added yet
                      </h3>
                      <p className="text-xs text-slate-400 max-w-[300px] mb-4">
                        Click &quot;Naya Habit Jodo&quot; to add a habit with start &amp; end time and get WhatsApp reminders 5 minutes before!
                      </p>
                      <button
                        onClick={handleOpenAddModal}
                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 shadow-md cursor-pointer"
                      >
                        Naya Habit Jodo
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {habits.map((habit) => {
                        const streak = calculateStreak(habit.history);
                        const rate = calculateCompletionRate(habit);

                        let colorClass = 'bg-indigo-500';
                        let checkedBg = 'bg-indigo-600 border-indigo-600 shadow-indigo-600/30';
                        if (habit.color === 'blue') {
                          colorClass = 'bg-blue-500';
                          checkedBg = 'bg-blue-600 border-blue-600 shadow-blue-600/30';
                        } else if (habit.color === 'green') {
                          colorClass = 'bg-emerald-500';
                          checkedBg = 'bg-emerald-600 border-emerald-600 shadow-emerald-600/30';
                        } else if (habit.color === 'orange') {
                          colorClass = 'bg-amber-500';
                          checkedBg = 'bg-amber-600 border-amber-600 shadow-amber-600/30';
                        } else if (habit.color === 'pink') {
                          colorClass = 'bg-pink-500';
                          checkedBg = 'bg-pink-600 border-pink-600 shadow-pink-600/30';
                        }

                        const hasTime = Boolean(habit.startTime);
                        const timeLabel = hasTime
                          ? habit.endTime
                            ? `${formatTime12Hr(habit.startTime)} - ${formatTime12Hr(habit.endTime)}`
                            : formatTime12Hr(habit.startTime)
                          : '';

                        return (
                          <div
                            key={habit.id}
                            className="grid grid-cols-[2.4fr_repeat(7,minmax(42px,1fr))_96px] gap-2.5 py-3.5 items-center hover:bg-slate-50/70 transition-colors rounded-xl px-1"
                          >
                            {/* Habit Info + Time Slot */}
                            <div className="flex flex-col pr-2 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorClass}`} />
                                <span
                                  className="font-extrabold text-sm text-slate-800 truncate"
                                  title={habit.name}
                                >
                                  {habit.name}
                                </span>
                              </div>
                              {habit.desc && (
                                <p className="text-[11px] text-slate-400 truncate pl-4.5 mt-0.5">
                                  {habit.desc}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5 pl-4.5 mt-1.5">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/60 px-1.5 py-0.5 rounded-md">
                                  🔥 {streak.currentStreak}d
                                </span>
                                <span className="text-[10px] font-semibold text-slate-400">
                                  {rate}%
                                </span>
                                {hasTime && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/70 px-1.5 py-0.5 rounded-md">
                                    <Clock size={10} /> {timeLabel}
                                  </span>
                                )}
                                {hasTime && habit.whatsappNotify !== false && (
                                  <span
                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded-md"
                                    title="WhatsApp notification 5 min before start time"
                                  >
                                    <MessageCircle size={10} /> 5m alert
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* 7 Weekday Checkboxes */}
                            {weekDays.map((day, dIdx) => {
                              const dateStr = formatDateString(day);
                              const isChecked = habit.history?.[dateStr] === true;
                              const isFuture = day > new Date();

                              return (
                                <button
                                  key={dIdx}
                                  onClick={() => toggleHabitDate(habit.id, dateStr)}
                                  disabled={isFuture}
                                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 flex items-center justify-center justify-self-center transition-all cursor-pointer ${
                                    isFuture
                                      ? 'opacity-20 cursor-not-allowed border-slate-200 bg-slate-50'
                                      : isChecked
                                      ? `${checkedBg} text-white shadow-md scale-[1.05]`
                                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                                  }`}
                                  aria-label={`Toggle habit for ${dateStr}`}
                                >
                                  {isChecked && (
                                    <CheckCircle2 size={18} strokeWidth={3} className="text-white" />
                                  )}
                                </button>
                              );
                            })}

                            {/* Actions */}
                            <div className="flex items-center justify-center gap-1">
                              {hasTime && (
                                <button
                                  onClick={() => handleTestWhatsAppReminder(habit.id)}
                                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                                  title="Send WhatsApp Reminder Now"
                                >
                                  <BellRing size={14} />
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenEditModal(habit)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                                title="Edit"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                onClick={() => handleDeleteHabit(habit.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* ================= MODAL: ADD / EDIT HABIT (WITH START & END TIME) ================= */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
            <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-[480px] max-h-[92vh] overflow-y-auto shadow-2xl animate-[fadeIn_0.2s_ease]">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 sticky top-0 z-10">
                <h3 className="font-extrabold text-base text-slate-800">
                  {editHabitId ? 'Habit Edit Karein' : 'Naya Habit Jodo'}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmitHabit} className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Habit Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    placeholder="e.g. Subah 6 baje walk par jaana"
                    value={habitName}
                    onChange={(e) => setHabitName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={120}
                    placeholder="e.g. Health aur routine behtar banana"
                    value={habitDesc}
                    onChange={(e) => setHabitDesc(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 font-medium resize-none"
                  />
                </div>

                {/* Start Time & End Time Selection */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                      <Clock size={14} className="text-indigo-600" />
                      Schedule Time (Optional)
                    </span>
                    {(habitStartTime || habitEndTime) && (
                      <button
                        type="button"
                        onClick={() => {
                          setHabitStartTime('');
                          setHabitEndTime('');
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear Time
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Start Time
                      </label>
                      <input
                        type="time"
                        value={habitStartTime}
                        onChange={(e) => setHabitStartTime(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        End Time
                      </label>
                      <input
                        type="time"
                        value={habitEndTime}
                        onChange={(e) => setHabitEndTime(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>

                  {/* 5-Minute Prior WhatsApp Notification Toggle */}
                  {habitStartTime && (
                    <label className="mt-3 pt-3 border-t border-slate-200/80 flex items-center justify-between gap-3 cursor-pointer">
                      <span className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                        <MessageCircle size={15} className="text-emerald-600 shrink-0" />
                        <span>Send WhatsApp alert 5 min before start</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={habitWhatsappNotify}
                        onChange={(e) => setHabitWhatsappNotify(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </label>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Accent Color
                  </label>
                  <div className="flex gap-3">
                    {[
                      { val: 'purple', bg: 'bg-indigo-600' },
                      { val: 'blue', bg: 'bg-blue-600' },
                      { val: 'green', bg: 'bg-emerald-600' },
                      { val: 'orange', bg: 'bg-amber-500' },
                      { val: 'pink', bg: 'bg-pink-500' },
                    ].map((c) => (
                      <button
                        type="button"
                        key={c.val}
                        onClick={() => setHabitColor(c.val)}
                        className={`w-8 h-8 rounded-full ${c.bg} flex items-center justify-center transition-all cursor-pointer ${
                          habitColor === c.val ? 'ring-4 ring-slate-800 scale-110' : 'opacity-80'
                        }`}
                      >
                        {habitColor === c.val && <CheckCircle2 size={16} className="text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingHabit}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingHabit && <Loader2 size={14} className="animate-spin" />}
                    <span>{editHabitId ? 'Update Habit' : 'Save Habit'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= MODAL: WHATSAPP ALERTS LOG ================= */}
        {isAlertsModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
            <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-[460px] max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-[fadeIn_0.2s_ease]">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-emerald-50/60">
                <div className="flex items-center gap-2">
                  <MessageCircle size={18} className="text-emerald-600" />
                  <h3 className="font-extrabold text-sm text-slate-800">
                    WhatsApp Notifications (+91 {currentUser?.mobile})
                  </h3>
                </div>
                <button
                  onClick={() => setIsAlertsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-3">
                {notifications.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-xs">
                    No WhatsApp notifications sent in this session yet. Set a habit Start Time to receive an alert 5 minutes prior!
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                        <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {item.type.replace('_', ' ')}
                        </span>
                        <span className="text-slate-400">
                          {new Date(item.sentAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= MODAL: LOGOUT CONFIRMATION ================= */}
        {isLogoutModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
            <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-[380px] shadow-2xl overflow-hidden animate-[fadeIn_0.2s_ease]">
              <div className="p-6 flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                  <LogOut size={24} />
                </div>
                <h3 className="font-black text-lg text-slate-900 mb-1">Logout Account</h3>
                <p className="text-xs text-slate-500 mb-5">
                  Are you sure you want to logout from +91 {currentUser?.mobile}?
                </p>

                <div className="flex gap-2.5 w-full">
                  <button
                    type="button"
                    disabled={logoutLoading}
                    onClick={() => setIsLogoutModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={logoutLoading}
                    onClick={handleLogoutConfirm}
                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {logoutLoading ? <Loader2 size={15} className="animate-spin" /> : 'Logout'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= MODAL: DELETE USER PERMANENTLY ================= */}
        {isDeleteModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
            <div className="bg-white border border-rose-200 rounded-3xl w-full max-w-[440px] shadow-2xl overflow-hidden animate-[fadeIn_0.2s_ease]">
              <div className="p-6 flex flex-col items-center text-center">
                <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-3">
                  <ShieldAlert size={28} />
                </div>
                <h3 className="font-black text-lg text-slate-900 mb-1">
                  Permanent Account Deletion
                </h3>
                <p className="text-xs text-slate-500 mb-5 leading-relaxed">
                  Are you sure you want to permanently delete your account and all saved habits? This action cannot be undone.
                </p>

                <div className="bg-rose-50 border border-rose-200/80 rounded-xl p-3 w-full text-left text-xs text-rose-800 mb-5 font-medium flex items-start gap-2">
                  <AlertTriangle size={16} className="shrink-0 text-rose-600 mt-0.5" />
                  <span>
                    Your registered number <b>+91 {currentUser?.mobile}</b> and all streak records will be permanently removed.
                  </span>
                </div>

                <div className="flex gap-2.5 w-full">
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={() => setIsDeleteModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={handlePermanentDeleteAccount}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {deleteLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <>
                        <Trash2 size={15} /> Delete Permanently
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Toast notifications */}
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 flex flex-col gap-2 z-50 max-w-[90vw]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-bold shadow-xl border flex items-center gap-2 animate-[fadeIn_0.2s_ease] ${
                t.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-700'
                  : t.type === 'whatsapp'
                  ? 'bg-emerald-700 text-white border-emerald-800'
                  : 'bg-slate-900 text-white border-slate-800'
              }`}
            >
              {t.type === 'whatsapp' && <MessageCircle size={16} className="shrink-0" />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>

        {/* Confetti canvas */}
        <canvas
          ref={canvasRef}
          className="fixed top-0 left-0 w-screen h-screen pointer-events-none z-[99]"
        />
      </div>
    </div>
  );
}
