import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, Trash2, Pin, FileText, Palette } from 'lucide-react';
import { cn } from '../../lib/utils';

interface Note {
  id: string;
  title: string;
  body: string;
  color: string;
  pinned: boolean;
  createdAt: string;
}

const NOTE_COLORS = [
  { label: 'Default', value: 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800' },
  { label: 'Indigo', value: 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800' },
  { label: 'Amber', value: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800' },
  { label: 'Emerald', value: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' },
  { label: 'Rose', value: 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800' },
  { label: 'Purple', value: 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800' },
];

const COLOR_DOTS = ['bg-white border-slate-300', 'bg-indigo-200', 'bg-amber-200', 'bg-emerald-200', 'bg-rose-200', 'bg-purple-200'];

function loadNotes(): Note[] {
  try {
    return JSON.parse(localStorage.getItem('lumina-notes') || '[]');
  } catch { return []; }
}

function saveNotes(notes: Note[]) {
  localStorage.setItem('lumina-notes', JSON.stringify(notes));
}

export function NotesView() {
  const [notes, setNotes] = useState<Note[]>(loadNotes);
  const [search, setSearch] = useState('');
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [selectedColor, setSelectedColor] = useState(0);

  useEffect(() => { saveNotes(notes); }, [notes]);

  const filtered = notes
    .filter(n => n.title.toLowerCase().includes(search.toLowerCase()) || n.body.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  const createNote = () => {
    if (!newTitle.trim() && !newBody.trim()) return;
    const note: Note = {
      id: `note-${Date.now()}`,
      title: newTitle.trim() || 'Untitled',
      body: newBody.trim(),
      color: NOTE_COLORS[selectedColor].value,
      pinned: false,
      createdAt: new Date().toISOString(),
    };
    setNotes(prev => [note, ...prev]);
    setNewTitle('');
    setNewBody('');
    setSelectedColor(0);
    setIsCreating(false);
  };

  const deleteNote = (id: string) => setNotes(prev => prev.filter(n => n.id !== id));
  const togglePin = (id: string) => setNotes(prev => prev.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n));

  const saveEdit = () => {
    if (!editingNote) return;
    setNotes(prev => prev.map(n => n.id === editingNote.id ? editingNote : n));
    setEditingNote(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notes</h1>
          <p className="text-slate-500 dark:text-slate-400">Your personal notes & ideas</p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm shadow-indigo-500/20 transition-all"
        >
          <Plus className="w-5 h-5" />
          New Note
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search notes..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
        />
      </div>

      {/* Create Note Panel */}
      <AnimatePresence>
        {isCreating && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-lg"
          >
            <input
              type="text"
              placeholder="Note title..."
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              autoFocus
              className="w-full text-lg font-semibold bg-transparent text-slate-900 dark:text-white placeholder-slate-400 outline-none mb-3"
            />
            <textarea
              placeholder="Write something..."
              value={newBody}
              onChange={e => setNewBody(e.target.value)}
              rows={4}
              className="w-full bg-transparent text-sm text-slate-700 dark:text-slate-300 placeholder-slate-400 outline-none resize-none"
            />
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-slate-400" />
                {COLOR_DOTS.map((dot, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedColor(i)}
                    className={cn('w-5 h-5 rounded-full border-2 transition-transform hover:scale-110', dot, selectedColor === i ? 'scale-125 border-slate-500' : 'border-transparent')}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setIsCreating(false)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">Cancel</button>
                <button onClick={createNote} className="px-4 py-2 text-sm bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl font-medium transition-colors">Save Note</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notes Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <FileText className="w-16 h-16 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
          <p className="text-slate-500 font-medium">No notes yet</p>
          <p className="text-slate-400 text-sm mt-1">Click "New Note" to create one</p>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-0">
          {filtered.map((note, i) => (
            <motion.div
              key={note.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.04 }}
              className={cn('break-inside-avoid mb-4 rounded-2xl border p-5 group relative transition-all hover:shadow-md cursor-pointer', note.color)}
              onClick={() => setEditingNote({ ...note })}
            >
              {note.pinned && (
                <div className="absolute top-3 right-3">
                  <Pin className="w-3.5 h-3.5 text-indigo-500 fill-indigo-500" />
                </div>
              )}
              <h3 className="font-bold text-slate-900 dark:text-white mb-2 pr-6 leading-tight">{note.title}</h3>
              {note.body && <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-6 leading-relaxed">{note.body}</p>}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100/50 dark:border-slate-700/50 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-xs text-slate-400">{new Date(note.createdAt).toLocaleDateString()}</span>
                <div className="flex items-center gap-1">
                  <button onClick={e => { e.stopPropagation(); togglePin(note.id); }} className="p-1.5 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 rounded-lg transition-colors">
                    <Pin className={cn('w-3.5 h-3.5', note.pinned ? 'text-indigo-500' : 'text-slate-400')} />
                  </button>
                  <button onClick={e => { e.stopPropagation(); deleteNote(note.id); }} className="p-1.5 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-lg transition-colors group/del">
                    <Trash2 className="w-3.5 h-3.5 text-slate-400 group-hover/del:text-rose-500 transition-colors" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingNote && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingNote(null)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={cn('relative w-full max-w-md rounded-3xl border p-6 shadow-2xl', editingNote.color)}
            >
              <input
                type="text"
                value={editingNote.title}
                onChange={e => setEditingNote({ ...editingNote, title: e.target.value })}
                className="w-full text-xl font-bold bg-transparent text-slate-900 dark:text-white outline-none mb-4"
              />
              <textarea
                value={editingNote.body}
                onChange={e => setEditingNote({ ...editingNote, body: e.target.value })}
                rows={8}
                className="w-full bg-transparent text-sm text-slate-700 dark:text-slate-300 outline-none resize-none"
              />
              <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-slate-200/50 dark:border-slate-700/50">
                <button onClick={() => setEditingNote(null)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">Cancel</button>
                <button onClick={saveEdit} className="px-4 py-2 text-sm bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl font-medium">Save</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
