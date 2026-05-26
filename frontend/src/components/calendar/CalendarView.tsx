import { useState, useEffect } from 'react';
import { 
  format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, 
  eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths,
  addWeeks, subWeeks, eachHourOfInterval, startOfDay, endOfDay, 
  setHours, setMinutes, isToday
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, MapPin, Calendar, List, Clock, LayoutGrid } from 'lucide-react';
import { cn } from '../../lib/utils';
import { TaskModal } from '../tasks/TaskModal';
import { motion } from 'framer-motion';
import { taskStore } from '../../lib/taskStore';

interface Task {
  _id: string;
  title: string;
  description?: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed' | 'missed';
  notes?: string;
  subtasks: { title: string; completed: boolean }[];
  category?: string;
  repeat?: string;
  attachments?: any[];
  reminderIntervals?: string[];
}

type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function CalendarView() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | undefined>(undefined);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchTasks();
    const unsubscribe = taskStore.subscribe(fetchTasks);
    return () => unsubscribe();
  }, []);

  const fetchTasks = () => {
    try {
      const data = taskStore.getAll();
      setTasks(data);
    } catch {} finally { setLoading(false); }
  };

  const handleSaveTask = async (taskData: any) => {
    try {
      if (selectedTask?._id) {
        taskStore.update(selectedTask._id, taskData);
      } else {
        taskStore.create(taskData);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving task:', err);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      taskStore.delete(taskId);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  const openCreateModal = (day: Date, hour?: number) => {
    setSelectedTask(undefined);
    const d = new Date(day);
    d.setHours(hour ?? 12, 0, 0, 0);
    setPrefilledDate(d.toISOString());
    setIsModalOpen(true);
  };

  const openEditModal = (task: Task, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedTask(task);
    setPrefilledDate(undefined);
    setIsModalOpen(true);
  };

  const isOverdue = (task: Task) => task.status !== 'completed' && new Date(task.dueDate) < new Date();
  const getGps = (task: Task) => task.notes?.startsWith('GPS Alert: ') ? task.notes.split(' | Notes: ')[0].replace('GPS Alert: ', '') : null;

  const taskBadgeClass = (task: Task) => cn(
    'px-2 py-0.5 rounded-md text-[11px] font-medium truncate border transition-all hover:scale-[1.02] shadow-sm cursor-pointer',
    task.status === 'completed' ? 'bg-emerald-50 dark:bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900 line-through'
    : isOverdue(task) ? 'bg-rose-50 dark:bg-rose-500/5 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900'
    : task.priority === 'high' ? 'bg-rose-50 dark:bg-rose-500/5 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900'
    : task.priority === 'medium' ? 'bg-amber-50 dark:bg-amber-500/5 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900'
    : 'bg-indigo-50 dark:bg-indigo-500/5 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900'
  );

  // ============ NAVIGATION ============
  const navigate = (dir: 1 | -1) => {
    if (viewMode === 'month') setCurrentDate(d => dir === 1 ? addMonths(d, 1) : subMonths(d, 1));
    else if (viewMode === 'week') setCurrentDate(d => addDays(d, dir * 7));
    else if (viewMode === 'day') setCurrentDate(d => addDays(d, dir));
    else setCurrentDate(d => addDays(d, dir * 7)); // agenda
  };

  const headerLabel = () => {
    if (viewMode === 'month') return format(currentDate, 'MMMM yyyy');
    if (viewMode === 'week') {
      const start = startOfWeek(currentDate, { weekStartsOn: 1 });
      return `${format(start, 'MMM d')} – ${format(addDays(start, 6), 'MMM d, yyyy')}`;
    }
    if (viewMode === 'day') return format(currentDate, 'EEEE, MMMM d, yyyy');
    return `Agenda: ${format(currentDate, 'MMM d')}`;
  };

  // ============ MONTH VIEW ============
  const MonthView = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: calStart, end: calEnd });
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i));

    return (
      <div className="flex-1 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          {weekDays.map((day, i) => (
            <div key={i} className="p-2.5 text-center border-r last:border-r-0 border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{format(day, 'EEE')}</span>
            </div>
          ))}
        </div>
        <div className="flex-1 grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-200 dark:divide-slate-800">
          {days.map((day, idx) => {
            const today = isToday(day);
            const inMonth = isSameMonth(day, currentDate);
            const dayTasks = tasks.filter(t => isSameDay(new Date(t.dueDate), day));
            return (
              <div
                key={idx}
                onClick={() => openCreateModal(day)}
                className={cn(
                  'p-2 flex flex-col min-h-[90px] cursor-pointer group/cell transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/20',
                  !inMonth && 'opacity-40'
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={cn(
                    'w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold',
                    today ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-300'
                  )}>{format(day, 'd')}</span>
                  <button
                    onClick={e => { e.stopPropagation(); openCreateModal(day); }}
                    className="opacity-0 group-hover/cell:opacity-100 transition-opacity p-0.5 text-slate-400 hover:text-indigo-600"
                  ><Plus className="w-3 h-3" /></button>
                </div>
                <div className="flex-1 space-y-0.5 overflow-hidden">
                  {dayTasks.slice(0, 3).map(task => (
                    <div key={task._id} onClick={e => openEditModal(task, e)} className={taskBadgeClass(task)}>
                      {task.title}
                    </div>
                  ))}
                  {dayTasks.length > 3 && <div className="text-[10px] text-indigo-500 font-bold px-1">+{dayTasks.length - 3}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ============ WEEK VIEW ============
  const WeekView = () => {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const displayHours = HOURS.slice(6, 23); // 6 AM to 10 PM

    return (
      <div className="flex-1 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
        {/* Day headers */}
        <div className="grid grid-cols-8 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex-shrink-0">
          <div className="p-2" /> {/* time column */}
          {weekDays.map((day, i) => (
            <div key={i} className="p-2.5 text-center border-l border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">{format(day, 'EEE')}</p>
              <p className={cn('text-base font-black mt-0.5', isToday(day) ? 'text-indigo-600' : 'text-slate-700 dark:text-slate-200')}>{format(day, 'd')}</p>
            </div>
          ))}
        </div>
        {/* Time grid */}
        <div className="flex-1 overflow-y-auto">
          {displayHours.map(hour => (
            <div key={hour} className="grid grid-cols-8 border-b border-slate-100 dark:border-slate-800/50 min-h-[60px]">
              <div className="px-3 py-1 text-right">
                <span className="text-[11px] text-slate-400 font-medium">{format(setHours(new Date(), hour), 'h a')}</span>
              </div>
              {weekDays.map((day, di) => {
                const dayHourTasks = tasks.filter(t => {
                  const d = new Date(t.dueDate);
                  return isSameDay(d, day) && d.getHours() === hour;
                });
                return (
                  <div
                    key={di}
                    onClick={() => openCreateModal(day, hour)}
                    className="border-l border-slate-100 dark:border-slate-800/50 p-1 cursor-pointer hover:bg-indigo-50/20 dark:hover:bg-indigo-500/5 transition-colors"
                  >
                    {dayHourTasks.map(task => (
                      <div key={task._id} onClick={e => openEditModal(task, e)} className={cn(taskBadgeClass(task), 'block mb-0.5 truncate')}>
                        {task.title}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  // ============ DAY VIEW ============
  const DayView = () => {
    const displayHours = HOURS.slice(6, 23);
    const dayTasks = tasks.filter(t => isSameDay(new Date(t.dueDate), currentDate));

    return (
      <div className="flex-1 flex gap-4">
        {/* Timeline */}
        <div className="flex-1 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex-shrink-0">
            <h3 className={cn('text-base font-bold', isToday(currentDate) ? 'text-indigo-600' : 'text-slate-900 dark:text-white')}>
              {isToday(currentDate) ? '📅 Today' : format(currentDate, 'EEEE, MMMM d')}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">{dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''} scheduled</p>
          </div>
          <div className="flex-1 overflow-y-auto">
            {displayHours.map(hour => {
              const hourTasks = dayTasks.filter(t => new Date(t.dueDate).getHours() === hour);
              const isCurrentHour = new Date().getHours() === hour && isToday(currentDate);
              return (
                <div
                  key={hour}
                  onClick={() => openCreateModal(currentDate, hour)}
                  className={cn('flex gap-3 border-b border-slate-100 dark:border-slate-800/50 px-4 py-2 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors min-h-[56px] group',
                    isCurrentHour && 'bg-indigo-50/30 dark:bg-indigo-500/5'
                  )}
                >
                  <div className="w-12 flex-shrink-0 text-right">
                    <span className={cn('text-xs font-semibold', isCurrentHour ? 'text-indigo-600' : 'text-slate-400')}>
                      {format(setHours(new Date(), hour), 'h a')}
                    </span>
                    {isCurrentHour && <div className="w-2 h-2 bg-indigo-600 rounded-full ml-auto mt-1" />}
                  </div>
                  <div className="flex-1 space-y-1">
                    {hourTasks.map(task => (
                      <div key={task._id} onClick={e => openEditModal(task, e)} className={cn(taskBadgeClass(task), 'block')}>
                        <span className="font-semibold">{task.title}</span>
                        {task.category && <span className="ml-2 opacity-70">{task.category}</span>}
                      </div>
                    ))}
                    {hourTasks.length === 0 && (
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-indigo-400 flex items-center gap-1">
                        <Plus className="w-3 h-3" /> Add task at {format(setHours(new Date(), hour), 'h a')}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Day summary sidebar */}
        <div className="w-64 space-y-3 flex-shrink-0">
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">All Tasks Today</h4>
            {dayTasks.length === 0 ? (
              <p className="text-xs text-slate-400">No tasks scheduled. Click the timeline to add one!</p>
            ) : (
              <div className="space-y-2">
                {dayTasks.map(task => (
                  <div key={task._id} onClick={() => openEditModal(task)} className="cursor-pointer flex items-start gap-2 group">
                    <div className={cn('w-2 h-2 rounded-full mt-1.5 flex-shrink-0',
                      task.priority === 'high' ? 'bg-rose-500' : task.priority === 'medium' ? 'bg-amber-500' : 'bg-slate-400'
                    )} />
                    <div>
                      <p className={cn('text-xs font-medium group-hover:text-indigo-600 transition-colors', task.status === 'completed' && 'line-through text-slate-400')}>
                        {task.title}
                      </p>
                      <p className="text-[11px] text-slate-400">{format(new Date(task.dueDate), 'h:mm a')}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ============ AGENDA VIEW ============
  const AgendaView = () => {
    const agendaStart = currentDate;
    const agendaDays = Array.from({ length: 14 }, (_, i) => addDays(agendaStart, i));
    const futureTasks = tasks.filter(t => new Date(t.dueDate) >= startOfDay(agendaStart)).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    const grouped = agendaDays.reduce<Record<string, Task[]>>((acc, day) => {
      const key = format(day, 'yyyy-MM-dd');
      acc[key] = futureTasks.filter(t => isSameDay(new Date(t.dueDate), day));
      return acc;
    }, {});

    return (
      <div className="flex-1 overflow-y-auto space-y-2">
        {agendaDays.map(day => {
          const key = format(day, 'yyyy-MM-dd');
          const dayTasks = grouped[key] || [];
          const today = isToday(day);
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                'bg-white dark:bg-slate-900/80 rounded-2xl border overflow-hidden',
                today ? 'border-indigo-200 dark:border-indigo-800' : 'border-slate-200 dark:border-slate-800'
              )}
            >
              <div className={cn('px-4 py-3 flex items-center justify-between', today ? 'bg-indigo-50 dark:bg-indigo-500/10' : 'bg-slate-50/50 dark:bg-slate-800/30')}>
                <div className="flex items-center gap-3">
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg',
                    today ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                  )}>
                    {format(day, 'd')}
                  </div>
                  <div>
                    <p className={cn('text-sm font-bold', today ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-700 dark:text-slate-200')}>
                      {today ? 'Today' : format(day, 'EEEE')}
                    </p>
                    <p className="text-xs text-slate-400">{format(day, 'MMMM d, yyyy')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {dayTasks.length > 0 && (
                    <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full',
                      today ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    )}>
                      {dayTasks.length} task{dayTasks.length > 1 ? 's' : ''}
                    </span>
                  )}
                  <button onClick={() => openCreateModal(day)} className="p-1 text-slate-400 hover:text-indigo-600 transition-colors">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {dayTasks.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/50">
                  {dayTasks.map(task => (
                    <div key={task._id} onClick={() => openEditModal(task)} className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors group">
                      <div className={cn('w-3 h-3 rounded-full flex-shrink-0',
                        task.priority === 'high' ? 'bg-rose-500' : task.priority === 'medium' ? 'bg-amber-500' : 'bg-slate-300'
                      )} />
                      <div className="flex-1">
                        <p className={cn('text-sm font-medium group-hover:text-indigo-600 transition-colors',
                          task.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                        )}>{task.title}</p>
                        <div className="flex items-center gap-3 mt-0.5">
                          <span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{format(new Date(task.dueDate), 'h:mm a')}</span>
                          {task.category && <span className="text-xs text-indigo-500">{task.category}</span>}
                          {getGps(task) && <span className="text-xs text-emerald-500 flex items-center gap-1"><MapPin className="w-3 h-3" />{getGps(task)}</span>}
                        </div>
                      </div>
                      <span className={cn('text-xs font-bold px-2 py-0.5 rounded-lg',
                        task.priority === 'high' ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        : task.priority === 'medium' ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500'
                      )}>{task.priority}</span>
                    </div>
                  ))}
                </div>
              )}
              {dayTasks.length === 0 && (
                <div className="px-4 py-3 text-xs text-slate-400 italic">No tasks — click + to schedule one</div>
              )}
            </motion.div>
          );
        })}
      </div>
    );
  };

  const viewModes: { id: CalendarViewMode; icon: any; label: string }[] = [
    { id: 'month', icon: LayoutGrid, label: 'Month' },
    { id: 'week', icon: Calendar, label: 'Week' },
    { id: 'day', icon: Clock, label: 'Day' },
    { id: 'agenda', icon: List, label: 'Agenda' },
  ];

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Calendar</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Plan and schedule your time</p>
        </div>

        <div className="flex items-center gap-3">
          {/* View mode toggle */}
          <div className="flex bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-1 rounded-xl gap-1">
            {viewModes.map(v => (
              <button
                key={v.id}
                onClick={() => setViewMode(v.id)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
                  viewMode === v.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                )}
              >
                <v.icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{v.label}</span>
              </button>
            ))}
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
            <button onClick={() => navigate(-1)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs font-bold text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-lg transition-colors">Today</button>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 min-w-[120px] text-center hidden md:block">{headerLabel()}</span>
            <button onClick={() => navigate(1)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* View content */}
      {loading ? (
        <div className="flex-1 bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400">
          Loading calendar...
        </div>
      ) : (
        <div className="flex-1 overflow-hidden flex flex-col">
          {viewMode === 'month' && <MonthView />}
          {viewMode === 'week' && <WeekView />}
          {viewMode === 'day' && <DayView />}
          {viewMode === 'agenda' && <AgendaView />}
        </div>
      )}

      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        task={selectedTask ? selectedTask : prefilledDate ? { dueDate: prefilledDate } : undefined}
      />
    </div>
  );
}
