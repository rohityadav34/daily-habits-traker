import React, { useState, useEffect, useRef } from 'react';

// --- Utility Functions ---

// Format date to local DD-MM-YYYY
const formatDateString = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy}`;
};

// Get string date offset by N days relative to today
const getOffsetDateString = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatDateString(d);
};

// Parse DD-MM-YYYY string into local Date object
const parseLocalDate = (dateStr) => {
  const parts = dateStr.split('-');

  return new Date(
    parseInt(parts[2], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[0], 10)
  );
};

// Get the Monday of the week containing the given date
const getMonday = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);

  const monday = new Date(d.setDate(diff));
  monday.setHours(0, 0, 0, 0);

  return monday;
};

// Generate 7 days of the week starting from Monday
const getWeekDays = (monday) => {
  const days = [];

  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(monday);
    nextDay.setDate(monday.getDate() + i);
    days.push(nextDay);
  }

  return days;
};

const WEEKDAYS_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

// --- Streak & Stat Calculation ---

const calculateStreak = (history) => {
  const completedDates = Object.keys(history)
    .filter((date) => history[date] === true)
    .map((dateStr) => parseLocalDate(dateStr))
    .sort((a, b) => a - b);

  if (completedDates.length === 0) {
    return {
      currentStreak: 0,
      maxStreak: 0
    };
  }

  // Longest streak
  let maxStreak = 0;
  let currentAccumulator = 0;
  let previousDate = null;

  for (let i = 0; i < completedDates.length; i++) {
    const currentDate = completedDates[i];

    if (previousDate === null) {
      currentAccumulator = 1;
    } else {
      const diffTime = currentDate - previousDate;
      const diffDays = Math.round(
        diffTime / (1000 * 60 * 60 * 24)
      );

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

  // Current streak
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

  return {
    currentStreak,
    maxStreak
  };
};

const calculateCompletionRate = (habit) => {
  const createdDate = parseLocalDate(habit.createdAt);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalDays = Math.max(
    1,
    Math.round(
      (today - createdDate) / (1000 * 60 * 60 * 24)
    ) + 1
  );

  const completedDays = Object.values(habit.history).filter(
    (value) => value === true
  ).length;

  return Math.round((completedDays / totalDays) * 100);
};

// --- Initial Seed Data ---

const MOCK_HABITS = [
  {
    id: 'mock-1',
    name: '🌅 Subah 6 baje uthna',
    desc: 'Wake up early to get a head start on the day.',
    color: 'green',
    createdAt: getOffsetDateString(-15),
    history: {}
  },
  {
    id: 'mock-2',
    name: '📖 30 min padhna',
    desc: 'Read books or learn new programming documentation.',
    color: 'blue',
    createdAt: getOffsetDateString(-15),
    history: {}
  },
  {
    id: 'mock-3',
    name: '💧 Paani 3 litre peena',
    desc: 'Stay hydrated throughout the day.',
    color: 'green',
    createdAt: getOffsetDateString(-15),
    history: {}
  }
];

// Seed history
MOCK_HABITS.forEach((habit, idx) => {
  const days = getWeekDays(getMonday(new Date()));

  days.forEach((day, dayIdx) => {
    const dateStr = formatDateString(day);

    if (idx === 0) {
      if (
        dayIdx === 0 ||
        dayIdx === 1 ||
        dayIdx === 2 ||
        dayIdx === 4
      ) {
        habit.history[dateStr] = true;
      }
    } else if (idx === 1) {
      if (dayIdx === 1 || dayIdx === 3) {
        habit.history[dateStr] = true;
      }
    } else if (idx === 2) {
      if (
        dayIdx === 0 ||
        dayIdx === 1 ||
        dayIdx === 2 ||
        dayIdx === 3 ||
        dayIdx === 4
      ) {
        habit.history[dateStr] = true;
      }
    }
  });
});

export default function Habit() {
  // --- States ---

  const [habits, setHabits] = useState(() => {
    const saved = localStorage.getItem(
      'aurahabits_react_data_light'
    );

    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return MOCK_HABITS;
      }
    }

    return MOCK_HABITS;
  });

  const [currentWeekStart, setCurrentWeekStart] = useState(
    () => getMonday(new Date())
  );

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Form states
  const [editHabitId, setEditHabitId] = useState(null);
  const [habitName, setHabitName] = useState('');
  const [habitDesc, setHabitDesc] = useState('');
  const [habitColor, setHabitColor] = useState('purple');

  // Canvas
  const canvasRef = useRef(null);
  const confettiActiveRef = useRef(false);
  const confettiParticlesRef = useRef([]);

  // Quote
  const [quote, setQuote] = useState({
    text: 'Chain ko todna mat.',
    author: 'Consistency is key'
  });

  // Save State
  useEffect(() => {
    localStorage.setItem(
      'aurahabits_react_data_light',
      JSON.stringify(habits)
    );
  }, [habits]);

  // Quote rotation
  useEffect(() => {
    const quotes = [
      {
        text: 'Chain ko todna mat.',
        author: 'AuraHabits'
      },
      {
        text: 'Consistency is what transforms average into excellence.',
        author: 'Unknown'
      },
      {
        text: 'Small daily improvements over time lead to stunning results.',
        author: 'Robin Sharma'
      },
      {
        text: 'Your future is created by what you do today, not tomorrow.',
        author: 'Robert Kiyosaki'
      }
    ];

    setQuote(
      quotes[Math.floor(Math.random() * quotes.length)]
    );
  }, []);

  // --- Toast Manager ---

  const addToast = (message, type = 'success') => {
    const id = Date.now();

    setToasts((prev) => [
      ...prev,
      {
        id,
        message,
        type
      }
    ]);

    setTimeout(() => {
      setToasts((prev) =>
        prev.filter((toast) => toast.id !== id)
      );
    }, 2800);
  };

  // --- Confetti ---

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

    const colors = [
      '#818cf8',
      '#c084fc',
      '#f472b6',
      '#10b981',
      '#3b82f6',
      '#f59e0b'
    ];

    class ConfettiParticle {
      constructor() {
        this.x = Math.random() * canvas.width;
        this.y =
          Math.random() * -canvas.height - 20;

        this.size = Math.random() * 8 + 4;
        this.color =
          colors[Math.floor(Math.random() * colors.length)];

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
        ctx.rotate(
          (this.angle * Math.PI) / 180
        );

        ctx.fillStyle = this.color;

        ctx.fillRect(
          -this.size / 2,
          -this.size / 2,
          this.size,
          this.size
        );

        ctx.restore();
      }
    }

    const animate = () => {
      if (
        !confettiActiveRef.current &&
        confettiParticlesRef.current.length === 0
      ) {
        ctx.clearRect(
          0,
          0,
          canvas.width,
          canvas.height
        );

        return;
      }

      ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      confettiParticlesRef.current.forEach(
        (particle, idx) => {
          particle.update();
          particle.draw();

          if (particle.y > canvas.height) {
            confettiParticlesRef.current.splice(idx, 1);
          }
        }
      );

      if (
        confettiActiveRef.current &&
        confettiParticlesRef.current.length < 150
      ) {
        for (let i = 0; i < 5; i++) {
          confettiParticlesRef.current.push(
            new ConfettiParticle()
          );
        }
      }

      requestAnimationFrame(animate);
    };

    const runLoop = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener(
        'resize',
        handleResize
      );

      cancelAnimationFrame(runLoop);
    };
  }, []);

  const triggerConfetti = () => {
    confettiActiveRef.current = true;

    setTimeout(() => {
      confettiActiveRef.current = false;
    }, 2500);
  };

  // --- Calendar ---

  const weekDays = getWeekDays(currentWeekStart);
  const todayStr = formatDateString(new Date());

  const handlePrevWeek = () => {
    const prev = new Date(currentWeekStart);

    prev.setDate(
      prev.getDate() - 7
    );

    setCurrentWeekStart(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(currentWeekStart);

    next.setDate(
      next.getDate() + 7
    );

    setCurrentWeekStart(next);
  };

  const handleGoToday = () => {
    setCurrentWeekStart(
      getMonday(new Date())
    );
  };

  // --- CRUD ---

  const handleOpenAddModal = () => {
    setEditHabitId(null);
    setHabitName('');
    setHabitDesc('');
    setHabitColor('green');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (habit) => {
    setEditHabitId(habit.id);
    setHabitName(habit.name);
    setHabitDesc(habit.desc || '');
    setHabitColor(habit.color);
    setIsModalOpen(true);
  };

  const handleDeleteHabit = (habitId, name) => {
    if (
      confirm(
        `Are you sure you want to delete "${name}"?`
      )
    ) {
      setHabits((prev) =>
        prev.filter(
          (habit) => habit.id !== habitId
        )
      );

      addToast(
        'Habit deleted',
        'error'
      );
    }
  };

  const handleSubmitHabit = (e) => {
    e.preventDefault();

    if (!habitName.trim()) return;

    if (editHabitId) {
      setHabits((prev) =>
        prev.map((habit) => {
          if (habit.id === editHabitId) {
            return {
              ...habit,
              name: habitName.trim(),
              desc: habitDesc.trim(),
              color: habitColor
            };
          }

          return habit;
        })
      );

      addToast(
        'Habit updated successfully'
      );
    } else {
      const newHabit = {
        id: 'habit-' + Date.now(),
        name: habitName.trim(),
        desc: habitDesc.trim(),
        color: habitColor,
        createdAt: formatDateString(
          new Date()
        ),
        history: {}
      };

      setHabits((prev) => [
        newHabit,
        ...prev
      ]);

      addToast(
        `"${habitName.trim()}" created!`
      );
    }

    setIsModalOpen(false);
    setHabitName('');
    setHabitDesc('');
    setHabitColor('green');
  };

  const toggleHabitDate = (
    habitId,
    dateStr
  ) => {
    setHabits((prev) => {
      const updated = prev.map(
        (habit) => {
          if (habit.id === habitId) {
            const wasChecked =
              habit.history[dateStr] === true;

            return {
              ...habit,
              history: {
                ...habit.history,
                [dateStr]: !wasChecked
              }
            };
          }

          return habit;
        }
      );

      const targetHabit =
        updated.find(
          (habit) =>
            habit.id === habitId
        );

      if (
        targetHabit &&
        targetHabit.history[dateStr] === true
      ) {
        const allCompleted =
          updated.every(
            (habit) =>
              habit.history[dateStr] === true
          );

        if (allCompleted) {
          triggerConfetti();

          addToast(
            'Sensational! All habits completed for today! 🌟'
          );
        } else {
          addToast(
            'Completed! 🔥'
          );
        }
      }

      return updated;
    });
  };

  // --- Stats ---

  const totalHabitsCount =
    habits.length;

  const bestStreakOverall =
    habits.length > 0
      ? Math.max(
          ...habits.map(
            (habit) =>
              calculateStreak(
                habit.history
              ).maxStreak
          ),
          0
        )
      : 0;

  const completedTodayCount =
    habits.filter(
      (habit) =>
        habit.history[todayStr] === true
    ).length;

  let totalPossibleChecks =
    habits.length * 7;

  let actualChecks = 0;

  habits.forEach((habit) => {
    weekDays.forEach((day) => {
      const dateStr =
        formatDateString(day);

      if (
        habit.history[dateStr] === true
      ) {
        actualChecks++;
      }
    });
  });

  const weeklyPct =
    totalPossibleChecks > 0
      ? Math.round(
          (actualChecks /
            totalPossibleChecks) *
            100
        )
      : 0;

  const radius = 50;

  const circumference =
    2 * Math.PI * radius;

  const strokeDashoffset =
    circumference -
    (weeklyPct / 100) *
      circumference;

  return (
    <div className="min-h-screen w-full bg-[#F5F5F0] p-0 sm:p-3 md:p-5 lg:p-8 flex items-center justify-center">

      {/* MAIN APP */}
      <div className="flex w-full h-screen sm:h-[calc(100vh-24px)] md:h-[calc(100vh-40px)] lg:h-[90vh] lg:max-h-[900px] lg:max-w-[1440px] overflow-hidden relative bg-[#F5F5F0] border border-slate-200/70 rounded-none sm:rounded-2xl lg:rounded-3xl shadow-[0_20px_60px_rgba(15,23,42,0.10)]">

        {/* ================= SIDEBAR ================= */}

        <aside
          className={`
            h-full
            border-r border-slate-200/70
            bg-[#FAFAF7]
            p-4 sm:p-5 lg:p-6
            flex flex-col
            gap-5 lg:gap-8
            overflow-y-auto
            shrink-0
            transition-all duration-300

            ${
              isSidebarOpen
                ? 'w-[280px] sm:w-[300px] lg:w-[320px] opacity-100'
                : 'w-0 opacity-0 p-0 border-r-0 pointer-events-none'
            }
          `}
        >

          {/* BRAND */}

          <div className="flex items-center gap-3 lg:gap-4 shrink-0">

            <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex justify-center items-center shadow-lg shadow-indigo-600/20 shrink-0">

              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-white"
              >
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>

            </div>

            <div className="min-w-0">

              <h1 className="text-lg lg:text-xl font-extrabold tracking-tight text-slate-800">
                AuraHabits
              </h1>

              <p className="text-[10px] lg:text-xs text-slate-500 truncate">
                Elevate your daily routine
              </p>

            </div>

          </div>

          {/* WEEKLY STATS */}

          <div className="bg-white border border-slate-200/70 shadow-[0_5px_20px_rgba(15,23,42,0.06)] rounded-2xl p-4 lg:p-5 flex flex-col items-center gap-4 lg:gap-5">

            <h3 className="text-sm font-semibold text-slate-700 self-start">
              Weekly Progress
            </h3>

            <div className="relative flex justify-center items-center">

              <svg className="w-[110px] h-[110px] lg:w-[120px] lg:h-[120px]">

                <circle
                  stroke="rgba(0,0,0,0.04)"
                  strokeWidth="8"
                  fill="transparent"
                  r={radius}
                  cx="60"
                  cy="60"
                />

                <circle
                  stroke="url(#progress-grad)"
                  strokeWidth="8"
                  fill="transparent"
                  r={radius}
                  cx="60"
                  cy="60"
                  strokeDasharray={`${circumference} ${circumference}`}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700 ease-out -rotate-90 origin-[60px_60px]"
                />

                <defs>

                  <linearGradient
                    id="progress-grad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop
                      offset="0%"
                      stopColor="#4f46e5"
                    />

                    <stop
                      offset="100%"
                      stopColor="#9333ea"
                    />
                  </linearGradient>

                </defs>

              </svg>

              <div className="absolute flex flex-col items-center justify-center">

                <span className="text-2xl font-extrabold text-slate-800 tracking-tight">
                  {weeklyPct}%
                </span>

                <span className="text-[9px] text-slate-500 uppercase tracking-wider">
                  Completed
                </span>

              </div>

            </div>

            <div className="grid grid-cols-2 w-full border-t border-slate-100 pt-4 text-center">

              <div className="border-r border-slate-100">

                <span className="block text-xl font-bold text-slate-800">
                  {totalHabitsCount}
                </span>

                <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                  Total Habits
                </span>

              </div>

              <div>

                <span className="block text-xl font-bold text-slate-800">
                  {bestStreakOverall}d
                </span>

                <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                  Best Streak
                </span>

              </div>

            </div>

          </div>

          {/* QUICK STATS */}

          <div className="flex flex-col gap-3">

            <div className="bg-white border border-slate-200/70 rounded-xl p-4 shadow-[0_4px_15px_rgba(15,23,42,0.05)] flex justify-between items-center">

              <div>

                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Aaj complete
                </span>

                <span className="block text-2xl font-extrabold text-slate-800 mt-1">
                  {completedTodayCount}{' '}
                  <span className="text-xs text-slate-400 font-normal">
                    / {totalHabitsCount}
                  </span>
                </span>

              </div>

              <span className="text-2xl">
                🎯
              </span>

            </div>

            <div className="bg-white border border-slate-200/70 rounded-xl p-4 shadow-[0_4px_15px_rgba(15,23,42,0.05)] flex justify-between items-center">

              <div>

                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Best streak
                </span>

                <span className="block text-2xl font-extrabold text-slate-800 mt-1">
                  {bestStreakOverall}{' '}
                  <span className="text-xs text-slate-400 font-normal">
                    din
                  </span>
                </span>

              </div>

              <span className="text-2xl">
                🔥
              </span>

            </div>

          </div>

          {/* QUOTE */}

          <div className="mt-auto border-l-2 border-indigo-500 pl-4 py-1">

            <p className="text-xs italic leading-relaxed text-slate-600 font-medium">
              "{quote.text}"
            </p>

            <span className="block text-[11px] font-bold text-indigo-600 mt-1">
              — {quote.author}
            </span>

          </div>

        </aside>

        {/* ================= MAIN ================= */}

        <main className="flex-1 flex flex-col p-3 sm:p-4 md:p-6 lg:p-8 overflow-y-auto min-w-0 bg-[#F5F5F0]">

          {/* HEADER */}

          <header className="bg-white border border-slate-200/70 shadow-[0_5px_22px_rgba(15,23,42,0.07)] rounded-2xl px-4 sm:px-5 lg:px-6 py-4 mb-4 sm:mb-6 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between shrink-0">

            <div className="flex items-center gap-3 sm:gap-4">

              <button
                onClick={() =>
                  setIsSidebarOpen(
                    !isSidebarOpen
                  )
                }
                className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-indigo-600 hover:bg-slate-50 shadow-sm transition-all shrink-0"
                title="Toggle Sidebar"
              >

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line
                    x1="4"
                    y1="12"
                    x2="20"
                    y2="12"
                  />

                  <line
                    x1="4"
                    y1="6"
                    x2="20"
                    y2="6"
                  />

                  <line
                    x1="4"
                    y1="18"
                    x2="20"
                    y2="18"
                  />
                </svg>

              </button>

              <div className="flex flex-col min-w-0">

                <span className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight">
                  Today
                </span>

                <span className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  {MONTHS_LONG[new Date().getMonth()]}{' '}
                  {new Date().getDate()},{' '}
                  {new Date().getFullYear()}
                </span>

              </div>

            </div>

            <button
              onClick={handleOpenAddModal}
              className="w-full sm:w-auto flex justify-center items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-600 text-white font-bold text-sm shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 hover:bg-indigo-700 transition-all"
            >

              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line
                  x1="12"
                  y1="5"
                  x2="12"
                  y2="19"
                />

                <line
                  x1="5"
                  y1="12"
                  x2="19"
                  y2="12"
                />
              </svg>

              Naya habit jodo

            </button>

          </header>

          {/* TRACKER */}

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 mb-4 sm:mb-6 shadow-[0_5px_22px_rgba(15,23,42,0.07)] overflow-x-auto shrink-0">

            <div className="min-w-[850px]">

              <div className="flex justify-between items-center mb-4">

                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Tracker Sheet
                </span>

                <div className="flex items-center gap-2">

                  <button
                    onClick={handlePrevWeek}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 hover:bg-slate-50 flex justify-center items-center transition-colors shadow-sm"
                    title="Previous Week"
                  >

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="15 18 9 12 15 6" />
                    </svg>

                  </button>

                  <button
                    onClick={handleGoToday}
                    className="px-3 h-8 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-500 hover:text-indigo-600 hover:bg-slate-50 flex justify-center items-center transition-colors shadow-sm"
                  >
                    Today
                  </button>

                  <button
                    onClick={handleNextWeek}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 hover:bg-slate-50 flex justify-center items-center transition-colors shadow-sm"
                    title="Next Week"
                  >

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>

                  </button>

                </div>

              </div>

              {/* CALENDAR HEADER */}

              <div className="grid grid-cols-[2fr_repeat(7,minmax(40px,60px))_80px] gap-4 text-center items-center">

                <div className="text-left text-xs font-bold text-slate-500 uppercase">
                  Habit details
                </div>

                {weekDays.map(
                  (day, idx) => {
                    const isToday =
                      formatDateString(day) ===
                      todayStr;

                    return (
                      <div
                        key={idx}
                        className="flex flex-col items-center gap-1.5"
                      >

                        <span
                          className={`text-[10px] font-bold ${
                            isToday
                              ? 'text-indigo-600'
                              : 'text-slate-400'
                          } uppercase`}
                        >
                          {WEEKDAYS_SHORT[idx]}
                        </span>

                        <div
                          className={`w-[34px] h-[34px] rounded-full flex justify-center items-center text-xs font-bold transition-colors ${
                            isToday
                              ? 'bg-indigo-500/10 border border-indigo-400 text-indigo-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {day.getDate()}
                        </div>

                      </div>
                    );
                  }
                )}

                <div className="text-xs font-bold text-slate-500 uppercase text-center">
                  Action
                </div>

              </div>

            </div>

          </div>

          {/* HABITS */}

          <div className="flex-1 flex flex-col min-h-0">

            <div className="flex flex-col gap-4 pb-6">

              {habits.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-white border border-slate-200 rounded-2xl shadow-[0_5px_22px_rgba(15,23,42,0.07)]">

                  <div className="text-slate-400 mb-5">

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="56"
                      height="56"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                      />

                      <path d="M8 14s1.5 2 4 2 4-2 4-2" />

                      <line
                        x1="9"
                        y1="9"
                        x2="9.01"
                        y2="9"
                      />

                      <line
                        x1="15"
                        y1="9"
                        x2="15.01"
                        y2="9"
                      />
                    </svg>

                  </div>

                  <h2 className="text-lg font-bold text-slate-800 mb-2">
                    Koi habit nahi jodi gayi hai
                  </h2>

                  <p className="text-xs text-slate-500 mb-6 max-w-[280px]">
                    Apna streak start krne ke liye
                    upar button pr click karein!
                  </p>

                  <button
                    onClick={handleOpenAddModal}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors shadow-sm"
                  >
                    Naya habit jodo
                  </button>

                </div>
              ) : (
                habits.map((habit) => {

                  const streaks =
                    calculateStreak(
                      habit.history
                    );

                  const rate =
                    calculateCompletionRate(
                      habit
                    );

                  // Colors
                  let hoverBorderClass =
                    'hover:border-indigo-200';

                  let dotColorClass =
                    'bg-indigo-600 shadow-indigo-600/30';

                  if (
                    habit.color === 'purple'
                  ) {
                    hoverBorderClass =
                      'hover:border-purple-300';

                    dotColorClass =
                      'bg-purple-600 shadow-purple-600/20';
                  } else if (
                    habit.color === 'pink'
                  ) {
                    hoverBorderClass =
                      'hover:border-pink-300';

                    dotColorClass =
                      'bg-pink-600 shadow-pink-600/20';
                  } else if (
                    habit.color === 'green'
                  ) {
                    hoverBorderClass =
                      'hover:border-emerald-300';

                    dotColorClass =
                      'bg-emerald-600 shadow-emerald-600/20';
                  } else if (
                    habit.color === 'orange'
                  ) {
                    hoverBorderClass =
                      'hover:border-orange-300';

                    dotColorClass =
                      'bg-orange-600 shadow-orange-600/20';
                  } else if (
                    habit.color === 'blue'
                  ) {
                    hoverBorderClass =
                      'hover:border-blue-300';

                    dotColorClass =
                      'bg-blue-600 shadow-blue-600/20';
                  }

                  return (
                    <div
                      key={habit.id}
                      className={`
                        bg-white
                        border border-slate-200/80
                        rounded-2xl
                        p-4 sm:p-5
                        grid
                        grid-cols-[2fr_repeat(7,minmax(40px,60px))_80px]
                        gap-4
                        items-center
                        shadow-[0_5px_20px_rgba(15,23,42,0.06)]
                        hover:shadow-[0_10px_30px_rgba(15,23,42,0.10)]
                        transition-all
                        duration-200
                        ${hoverBorderClass}
                        min-w-[850px]
                      `}
                    >

                      {/* DETAILS */}

                      <div className="flex flex-col gap-1 overflow-hidden pr-2">

                        <div className="flex items-center gap-2.5">

                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 shadow-md ${dotColorClass}`}
                          />

                          <span
                            className="font-bold text-slate-800 whitespace-nowrap overflow-hidden text-ellipsis text-sm sm:text-base"
                            title={habit.name}
                          >
                            {habit.name}
                          </span>

                        </div>

                        <p
                          className="text-xs text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis"
                          title={habit.desc}
                        >
                          {habit.desc ||
                            'No description'}
                        </p>

                        <div className="flex items-center gap-3 mt-1.5">

                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-100 px-2 py-0.5 rounded">
                            🔥 {streaks.currentStreak}{' '}
                            din ki streak
                          </span>

                          <span className="text-[10px] font-semibold text-slate-400">
                            Rate: {rate}%
                          </span>

                        </div>

                      </div>

                      {/* DAYS */}

                      {weekDays.map(
                        (day, dIdx) => {

                          const dateStr =
                            formatDateString(
                              day
                            );

                          const isChecked =
                            habit.history[
                              dateStr
                            ] === true;

                          const isFuture =
                            day > new Date();

                          let checkBgClass =
                            'border-slate-200 bg-slate-50/30 hover:border-slate-300';

                          let checkSvgColor =
                            'text-transparent';

                          if (isChecked) {

                            checkSvgColor =
                              'text-white';

                            if (
                              habit.color ===
                              'purple'
                            ) {
                              checkBgClass =
                                'bg-purple-600 border-purple-600 shadow-md shadow-purple-600/25 scale-[1.03]';
                            } else if (
                              habit.color ===
                              'pink'
                            ) {
                              checkBgClass =
                                'bg-pink-600 border-pink-600 shadow-md shadow-pink-600/25 scale-[1.03]';
                            } else if (
                              habit.color ===
                              'green'
                            ) {
                              checkBgClass =
                                'bg-emerald-600 border-emerald-600 shadow-md shadow-emerald-600/25 scale-[1.03]';
                            } else if (
                              habit.color ===
                              'orange'
                            ) {
                              checkBgClass =
                                'bg-orange-500 border-orange-500 shadow-md shadow-orange-500/25 scale-[1.03]';
                            } else if (
                              habit.color ===
                              'blue'
                            ) {
                              checkBgClass =
                                'bg-blue-600 border-blue-600 shadow-md shadow-blue-600/25 scale-[1.03]';
                            }

                          }

                          return (
                            <button
                              key={dIdx}
                              onClick={() =>
                                toggleHabitDate(
                                  habit.id,
                                  dateStr
                                )
                              }
                              disabled={
                                isFuture
                              }
                              className={`
                                w-9 h-9
                                rounded-full
                                border
                                flex
                                justify-center
                                items-center
                                justify-self-center
                                transition-all
                                ${
                                  isFuture
                                    ? 'opacity-10 cursor-not-allowed'
                                    : 'cursor-pointer'
                                }
                                ${checkBgClass}
                              `}
                              aria-label={`Toggle habit check for ${dateStr}`}
                            >

                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={`transition-transform duration-200 ${checkSvgColor} ${
                                  isChecked
                                    ? 'scale-100'
                                    : 'scale-50'
                                }`}
                              >
                                <polyline points="20 6 9 17 4 12" />
                              </svg>

                            </button>
                          );
                        }
                      )}

                      {/* ACTIONS */}

                      <div className="flex justify-center items-center gap-1">

                        <button
                          onClick={() =>
                            handleOpenEditModal(
                              habit
                            )
                          }
                          className="w-8 h-8 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 flex justify-center items-center transition-colors"
                          title="Edit Habit"
                        >

                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>

                        </button>

                        <button
                          onClick={() =>
                            handleDeleteHabit(
                              habit.id,
                              habit.name
                            )
                          }
                          className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 flex justify-center items-center transition-colors"
                          title="Delete Habit"
                        >

                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-2-2-2V6" />
                            <path d="M8 6V4c0-1 2-2 2-2h4c1 0 2 2 2 2v2" />
                          </svg>

                        </button>

                      </div>

                    </div>
                  );
                })
              )}

            </div>

          </div>

        </main>

        {/* ================= MODAL ================= */}

        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex justify-center items-center p-4">

            <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-[460px] max-h-[90vh] overflow-y-auto shadow-2xl">

              <div className="px-5 sm:px-6 py-5 border-b border-slate-100 flex justify-between items-center">

                <h2 className="text-lg font-bold text-slate-800 tracking-tight">
                  {editHabitId
                    ? 'Edit Habit Details'
                    : 'Naya habit jodo'}
                </h2>

                <button
                  onClick={() =>
                    setIsModalOpen(false)
                  }
                  className="text-slate-400 hover:text-slate-700 transition-colors"
                >

                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line
                      x1="18"
                      y1="6"
                      x2="6"
                      y2="18"
                    />

                    <line
                      x1="6"
                      y1="6"
                      x2="18"
                      y2="18"
                    />
                  </svg>

                </button>

              </div>

              <form
                onSubmit={
                  handleSubmitHabit
                }
                className="p-5 sm:p-6 flex flex-col gap-5"
              >

                <div className="flex flex-col gap-2">

                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Habit Name
                  </label>

                  <input
                    type="text"
                    value={habitName}
                    onChange={(e) =>
                      setHabitName(
                        e.target.value
                      )
                    }
                    placeholder="e.g. Subah 6 baje uthna"
                    required
                    maxLength={50}
                    className="bg-slate-50/50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
                  />

                </div>

                <div className="flex flex-col gap-2">

                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Description (Optional)
                  </label>

                  <textarea
                    value={habitDesc}
                    onChange={(e) =>
                      setHabitDesc(
                        e.target.value
                      )
                    }
                    placeholder="e.g. Daily routine goal"
                    rows={3}
                    maxLength={120}
                    className="bg-slate-50/50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all resize-none"
                  />

                </div>

                {/* COLORS */}

                <div className="flex flex-col gap-2">

                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Color Accent
                  </label>

                  <div className="flex flex-wrap gap-4 items-center pt-1.5">

                    {[
                      {
                        val: 'purple',
                        bg: 'bg-purple-500'
                      },
                      {
                        val: 'pink',
                        bg: 'bg-pink-500'
                      },
                      {
                        val: 'green',
                        bg: 'bg-emerald-500'
                      },
                      {
                        val: 'orange',
                        bg: 'bg-orange-500'
                      },
                      {
                        val: 'blue',
                        bg: 'bg-blue-500'
                      }
                    ].map(
                      (colorOpt) => (
                        <label
                          key={
                            colorOpt.val
                          }
                          className="relative cursor-pointer"
                        >

                          <input
                            type="radio"
                            name="color"
                            value={
                              colorOpt.val
                            }
                            checked={
                              habitColor ===
                              colorOpt.val
                            }
                            onChange={() =>
                              setHabitColor(
                                colorOpt.val
                              )
                            }
                            className="sr-only"
                          />

                          <span
                            className={`
                              block
                              w-7 h-7
                              rounded-full
                              border-2
                              transition-all
                              ${
                                habitColor ===
                                colorOpt.val
                                  ? 'border-slate-800 scale-110 shadow-md'
                                  : 'border-transparent'
                              }
                              ${colorOpt.bg}
                            `}
                          />

                        </label>
                      )
                    )}

                  </div>

                </div>

                {/* BUTTONS */}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 border-t border-slate-100 pt-5 mt-2">

                  <button
                    type="button"
                    onClick={() =>
                      setIsModalOpen(false)
                    }
                    className="px-4 py-2.5 text-sm font-semibold text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 transition-all shadow-md shadow-indigo-600/10"
                  >
                    {editHabitId
                      ? 'Update Habit'
                      : 'Save Habit'}
                  </button>

                </div>

              </form>

            </div>

          </div>
        )}

        {/* ================= TOAST ================= */}

        <div className="fixed bottom-4 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 flex flex-col gap-2.5 z-[1000]">

          {toasts.map((toast) => {

            let leftBorder =
              'border-l-indigo-600';

            let svgIcon = (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-indigo-600 shrink-0"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                />

                <polyline points="12 8 12 12 16 14" />
              </svg>
            );

            if (
              toast.type === 'error'
            ) {
              leftBorder =
                'border-l-red-500';

              svgIcon = (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-red-500 shrink-0"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                  />

                  <line
                    x1="15"
                    y1="9"
                    x2="9"
                    y2="15"
                  />

                  <line
                    x1="9"
                    y1="9"
                    x2="15"
                    y2="15"
                  />
                </svg>
              );
            }

            return (
              <div
                key={toast.id}
                className={`
                  bg-white
                  border border-slate-200/80
                  rounded-lg
                  px-4 sm:px-5
                  py-3.5
                  text-sm
                  font-medium
                  text-slate-800
                  shadow-xl
                  flex
                  items-center
                  gap-3
                  border-l-4
                  ${leftBorder}
                `}
              >

                {svgIcon}

                <span>
                  {toast.message}
                </span>

              </div>
            );
          })}

        </div>

        {/* CONFETTI */}

        <canvas
          ref={canvasRef}
          className="fixed top-0 left-0 w-screen h-screen pointer-events-none z-[99]"
        />

      </div>
    </div>
  );
}