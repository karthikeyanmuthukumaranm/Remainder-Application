import { useState, useEffect } from 'react';
import { Plus, Check, Clock, AlertCircle, MapPin, ListTodo, Search,
         Paperclip, RepeatIcon, Filter, GripVertical, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';
import { TaskModal } from './TaskModal';
import { taskStore, type Task } from '../../lib/taskStore';
import { toast } from '../../lib/toast';
import { playAlarmSound } from '../../lib/utils';
import { rescheduleNotifications } from '../../lib/backgroundNotifications';

type Tab = 'All Tasks' | 'Today' | 'Upcoming' | 'Completed' | 'Missed';
type PriorityFilter = 'all' | 'high' | 'medium' | 'low';

export function TasksView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('All Tasks');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | undefined>(undefined);
  const [showFilters, setShowFilters] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    loadTasks();
    const unsubscribe = taskStore.subscribe(() => {
      setTasks(taskStore.getAll());
    });
    return () => unsubscribe();
  }, []);

  const loadTasks = () => {
    taskStore.markMissed();
    setTasks(taskStore.getAll());
    setLoading(false);
  };

  const toggleTaskStatus = (e: React.MouseEvent, taskId: string, currentStatus: string) => {
    e.stopPropagation();
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    const updated = taskStore.update(taskId, { status: newStatus as Task['status'] });
    if (updated) {
      setTasks(taskStore.getAll());
      if (newStatus === 'completed') {
        const today = new Date().toDateString();
        const last = localStorage.getItem('lastCompletedDate');
        if (last !== today) {
          const streak = parseInt(localStorage.getItem('productivityStreak') || '0');
          const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
          localStorage.setItem('productivityStreak', String(last === yesterday.toDateString() ? streak + 1 : 1));
          localStorage.setItem('lastCompletedDate', today);
        }
        playAlarmSound('chime', 0.4);
        toast.success(`✅ "${updated.title}" completed! 🎉`);
        rescheduleNotifications(); // remove from background schedule
      } else {
        toast.info(`Task marked as pending`);
      }
    }
  };

  const handleSaveTask = (taskData: any) => {
    if (selectedTask?._id) {
      const updated = taskStore.update(selectedTask._id, taskData);
      if (updated) {
        setTasks(taskStore.getAll());
        toast.success('✏️ Task updated successfully!');
        rescheduleNotifications();
      } else { toast.error('Failed to update task'); }
    } else {
      const created = taskStore.create(taskData);
      setTasks(taskStore.getAll());
      playAlarmSound('chime', 0.3);
      toast.success(`🎯 Task "${created.title}" created!`);
      rescheduleNotifications();
    }
    setIsModalOpen(false);
    setSelectedTask(undefined);
  };

  const handleDeleteTask = (taskId: string) => {
    const task = taskStore.getById(taskId);
    const ok = taskStore.delete(taskId);
    if (ok) {
      setTasks(taskStore.getAll());
      setIsModalOpen(false);
      setSelectedTask(undefined);
      toast.success(`🗑️ "${task?.title}" deleted`);
    }
  };

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    (e.currentTarget as HTMLElement).style.opacity = '0.5';
  };
  const handleDragEnd = (e: React.DragEvent) => {
    (e.currentTarget as HTMLElement).style.opacity = '1';
    if (draggedId && dragOverId && draggedId !== dragOverId) {
      const reordered = [...tasks];
      const from = reordered.findIndex(t => t._id === draggedId);
      const to = reordered.findIndex(t => t._id === dragOverId);
      if (from !== -1 && to !== -1) { const [m] = reordered.splice(from, 1); reordered.splice(to, 0, m); setTasks(reordered); }
    }
    setDraggedId(null); setDragOverId(null);
  };
  const handleDragOver = (e: React.DragEvent, taskId: string) => {
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== taskId) setDragOverId(taskId);
  };

  const now = new Date();
  const isToday = (d: Date) => d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  const isUpcoming = (d: Date) => d > new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  const isOverdue = (t: Task) => t.status !== 'completed' && new Date(t.dueDate) < now;
  const getGps = (t: Task) => t.notes?.startsWith('GPS Alert: ') ? t.notes.split(' | Notes: ')[0].replace('GPS Alert: ', '') : null;

  const filteredTasks = tasks.filter(t => {
    const d = new Date(t.dueDate);
    let tab = true;
    if (activeTab === 'Today') tab = t.status !== 'completed' && isToday(d);
    else if (activeTab === 'Upcoming') tab = t.status !== 'completed' && isUpcoming(d);
    else if (activeTab === 'Completed') tab = t.status === 'completed';
    else if (activeTab === 'Missed') tab = t.status === 'missed' || isOverdue(t);
    const pri = priorityFilter === 'all' || t.priority === priorityFilter;
    const q = !search || t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.description?.toLowerCase().includes(search.toLowerCase()) ||
      t.category?.toLowerCase().includes(search.toLowerCase());
    return tab && pri && q;
  });

  const counts: Record<string, number> = {
    'All Tasks': tasks.length,
    'Today': tasks.filter(t => t.status !== 'completed' && isToday(new Date(t.dueDate))).length,
    'Upcoming': tasks.filter(t => t.status !== 'completed' && isUpcoming(new Date(t.dueDate))).length,
    'Completed': tasks.filter(t => t.status === 'completed').length,
    'Missed': tasks.filter(t => t.status === 'missed' || isOverdue(t)).length,
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Tasks</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">{tasks.length} tasks · offline mode</p>
        </div>
        <button
          onClick={() => { setSelectedTask(undefined); setIsModalOpen(true); }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm shadow-indigo-500/20 transition-all hover:scale-105 active:scale-95"
        >
          <Plus className="w-5 h-5" /> <span className="hidden sm:inline">New Task</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input type="text" placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)}
          className="w-full pl-11 pr-12 py-2.5 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-400 outline-none transition-all" />
        <button onClick={() => setShowFilters(!showFilters)}
          className={cn('absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-colors', showFilters ? 'bg-indigo-100 dark:bg-indigo-500/10 text-indigo-600' : 'text-slate-400')}>
          <Filter className="w-4 h-4" />
        </button>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden mb-4">
            <div className="flex gap-2 flex-wrap">
              {(['all', 'high', 'medium', 'low'] as PriorityFilter[]).map(p => (
                <button key={p} onClick={() => setPriorityFilter(p)}
                  className={cn('px-3 py-1.5 rounded-full text-xs font-semibold transition-all border',
                    priorityFilter === p
                      ? p === 'high' ? 'bg-rose-500 text-white border-rose-500' : p === 'medium' ? 'bg-amber-500 text-white border-amber-500' : p === 'low' ? 'bg-slate-600 text-white border-slate-600' : 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  )}>
                  {p === 'all' ? '⚡ All' : p === 'high' ? '🔴 High' : p === 'medium' ? '🟡 Medium' : '🔵 Low'}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="flex gap-1.5 mb-5 overflow-x-auto pb-1 no-scrollbar">
        {(['All Tasks', 'Today', 'Upcoming', 'Completed', 'Missed'] as Tab[]).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={cn('px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border flex items-center gap-1.5 flex-shrink-0',
              activeTab === tab
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
            )}>
            {tab}
            {counts[tab] > 0 && <span className={cn('text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center',
              activeTab === tab ? 'bg-white/20 text-white dark:bg-slate-900/20 dark:text-slate-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            )}>{counts[tab]}</span>}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pb-8">
        {loading ? (
          <div className="space-y-2.5">{[1,2,3].map(i => <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />)}</div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <ListTodo className="w-8 h-8 text-slate-400" />
            </div>
            <p className="text-slate-500 font-medium">No tasks found</p>
            <p className="text-slate-400 text-sm mt-1">{search ? 'Try a different search.' : 'Tap + New Task to add one!'}</p>
            {!search && <button onClick={() => { setSelectedTask(undefined); setIsModalOpen(true); }}
              className="mt-4 bg-indigo-600 text-white px-5 py-2 rounded-xl text-sm font-medium">+ Create First Task</button>}
          </div>
        ) : filteredTasks.map(task => {
          const gps = getGps(task);
          const overdue = isOverdue(task);
          const done = task.subtasks?.filter(s => s.completed).length || 0;
          const total = task.subtasks?.length || 0;
          const hasFiles = (task.attachments?.length || 0) > 0;
          const dragging = dragOverId === task._id && draggedId !== task._id;

          return (
            <div key={task._id} draggable
              onDragStart={e => handleDragStart(e, task._id)}
              onDragEnd={handleDragEnd}
              onDragOver={e => handleDragOver(e, task._id)}
              onDragLeave={() => setDragOverId(null)}
              onClick={() => { setSelectedTask(task); setIsModalOpen(true); }}
              className={cn(
                'p-4 rounded-2xl border flex items-center gap-3 group cursor-pointer transition-all select-none',
                task.status === 'completed'
                  ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
                  : overdue
                    ? 'bg-rose-50/30 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/30'
                    : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md',
                dragging && 'border-indigo-400 dark:border-indigo-500 scale-[1.01] shadow-lg'
              )}>
              <div className="text-slate-300 cursor-grab opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                onClick={e => e.stopPropagation()}>
                <GripVertical className="w-4 h-4" />
              </div>

              <button onClick={e => toggleTaskStatus(e, task._id, task.status)}
                className={cn('w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all',
                  task.status === 'completed'
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500 text-transparent hover:bg-indigo-50'
                )}>
                <Check className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className={cn('font-semibold text-sm', task.status === 'completed' ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white')}>
                    {task.title}
                  </h3>
                  {task.repeat && task.repeat !== 'none' && <RepeatIcon className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />}
                  {overdue && <span className="flex items-center gap-0.5 text-rose-500 text-xs font-semibold bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded-full flex-shrink-0">
                    <AlertCircle className="w-3 h-3" />Overdue
                  </span>}
                  {task.category && <span className="text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded-full flex-shrink-0 flex items-center gap-1">
                    <Tag className="w-2.5 h-2.5" />{task.category}
                  </span>}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{format(new Date(task.dueDate), 'MMM d, h:mm a')}</span>
                  {gps && <span className="flex items-center gap-1 text-emerald-600"><MapPin className="w-3 h-3" />{gps}</span>}
                  {total > 0 && <span className="flex items-center gap-1"><ListTodo className="w-3 h-3" />{done}/{total}</span>}
                  {hasFiles && <span className="flex items-center gap-1"><Paperclip className="w-3 h-3" />{task.attachments?.length}</span>}
                </div>
              </div>

              <div className={cn('px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider flex-shrink-0',
                task.priority === 'high' && 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
                task.priority === 'medium' && 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
                task.priority === 'low' && 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
              )}>
                {task.priority}
              </div>
            </div>
          );
        })}
      </div>

      <TaskModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setSelectedTask(undefined); }}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        task={selectedTask}
      />
    </div>
  );
}
