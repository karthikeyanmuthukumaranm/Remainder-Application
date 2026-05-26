import express from 'express';
import Task from '../models/Task';

const router = express.Router();

// Enhanced NLP-based AI command parser
router.post('/parse-command', async (req, res) => {
  try {
    const { command } = req.body;
    const lower = command.toLowerCase();
    
    let title = command;
    let dueDate = new Date();
    let priority: 'low' | 'medium' | 'high' = 'medium';
    let repeat: 'none' | 'daily' | 'weekly' | 'monthly' = 'none';

    // === Date/Time Parsing ===
    if (lower.includes('today')) {
      // keep today
    } else if (lower.includes('tomorrow')) {
      dueDate.setDate(dueDate.getDate() + 1);
    } else if (lower.includes('next week')) {
      dueDate.setDate(dueDate.getDate() + 7);
    } else if (lower.includes('monday')) {
      const day = dueDate.getDay();
      const daysUntilMonday = (1 - day + 7) % 7 || 7;
      dueDate.setDate(dueDate.getDate() + daysUntilMonday);
    } else if (lower.includes('friday')) {
      const day = dueDate.getDay();
      const daysUntilFriday = (5 - day + 7) % 7 || 7;
      dueDate.setDate(dueDate.getDate() + daysUntilFriday);
    }

    // Time patterns
    const timeMatch = lower.match(/(\d{1,2})\s*(am|pm)/);
    if (timeMatch) {
      let hour = parseInt(timeMatch[1]);
      const period = timeMatch[2];
      if (period === 'pm' && hour !== 12) hour += 12;
      if (period === 'am' && hour === 12) hour = 0;
      dueDate.setHours(hour, 0, 0, 0);
    } else if (lower.includes('noon')) {
      dueDate.setHours(12, 0, 0, 0);
    } else if (lower.includes('midnight')) {
      dueDate.setHours(23, 59, 0, 0);
    } else if (lower.includes('morning')) {
      dueDate.setHours(9, 0, 0, 0);
    } else if (lower.includes('evening')) {
      dueDate.setHours(18, 0, 0, 0);
    } else if (lower.includes('night')) {
      dueDate.setHours(21, 0, 0, 0);
    } else {
      dueDate.setHours(dueDate.getHours() + 1, 0, 0, 0); // default: next hour
    }

    // Priority detection
    if (lower.includes('urgent') || lower.includes('important') || lower.includes('asap') || lower.includes('critical')) {
      priority = 'high';
    } else if (lower.includes('low priority') || lower.includes('whenever') || lower.includes('eventually')) {
      priority = 'low';
    }

    // Repeat detection
    if (lower.includes('every day') || lower.includes('daily')) {
      repeat = 'daily';
    } else if (lower.includes('every week') || lower.includes('weekly')) {
      repeat = 'weekly';
    } else if (lower.includes('every month') || lower.includes('monthly')) {
      repeat = 'monthly';
    }

    // === Smart Title Extraction ===
    // Remove time/date words from title
    const stopWords = [
      'add task', 'add', 'create task', 'create', 'remind me to', 'remind me',
      'tomorrow', 'today', 'tonight', 'morning', 'evening', 'night', 'noon', 'midnight',
      'next week', 'next monday', 'next friday', 'monday', 'friday',
      'urgent', 'important', 'asap', 'critical',
      'every day', 'daily', 'every week', 'weekly', 'every month', 'monthly',
      'low priority', 'high priority',
    ];
    
    // Remove matched time pattern  
    title = title.replace(/\d{1,2}\s*(am|pm)/gi, '');
    
    stopWords.forEach(word => {
      title = title.replace(new RegExp(word, 'gi'), '');
    });
    
    title = title.trim().replace(/\s+/g, ' ');
    if (!title || title.length < 2) title = 'New Smart Task';
    
    // Capitalize first letter
    title = title.charAt(0).toUpperCase() + title.slice(1);

    // === AI Suggested Subtasks based on keywords ===
    const suggestedSubtasks: { title: string; completed: boolean }[] = [];
    
    if (lower.includes('presentation') || lower.includes('ppt') || lower.includes('slides')) {
      suggestedSubtasks.push(
        { title: 'Research & gather content', completed: false },
        { title: 'Create slide structure', completed: false },
        { title: 'Design slides', completed: false },
        { title: 'Add visuals & charts', completed: false },
        { title: 'Rehearse presentation', completed: false },
      );
    } else if (lower.includes('report') || lower.includes('document') || lower.includes('write')) {
      suggestedSubtasks.push(
        { title: 'Outline the document', completed: false },
        { title: 'Draft first version', completed: false },
        { title: 'Review and edit', completed: false },
        { title: 'Final proofreading', completed: false },
      );
    } else if (lower.includes('meeting') || lower.includes('call')) {
      suggestedSubtasks.push(
        { title: 'Prepare agenda', completed: false },
        { title: 'Gather relevant materials', completed: false },
        { title: 'Take notes during meeting', completed: false },
        { title: 'Send follow-up summary', completed: false },
      );
    } else if (lower.includes('project') || lower.includes('assignment')) {
      suggestedSubtasks.push(
        { title: 'Define requirements', completed: false },
        { title: 'Plan & schedule work', completed: false },
        { title: 'Execute tasks', completed: false },
        { title: 'Review & submit', completed: false },
      );
    } else if (lower.includes('study') || lower.includes('exam') || lower.includes('test')) {
      suggestedSubtasks.push(
        { title: 'Review lecture notes', completed: false },
        { title: 'Read textbook chapters', completed: false },
        { title: 'Practice problems', completed: false },
        { title: 'Take mock test', completed: false },
      );
    } else {
      suggestedSubtasks.push(
        { title: 'Plan approach', completed: false },
        { title: 'Execute main task', completed: false },
        { title: 'Review & finalize', completed: false },
      );
    }

    const newTask = new Task({
      title,
      dueDate,
      priority,
      status: 'pending',
      repeat,
      reminderIntervals: ['15 min'],
      subtasks: suggestedSubtasks,
    });

    const savedTask = await newTask.save();
    res.status(201).json({ 
      message: 'Command processed successfully', 
      task: savedTask,
      parsed: { title, dueDate, priority, repeat }
    });
  } catch (error) {
    res.status(500).json({ message: 'AI Processing Error' });
  }
});

// AI endpoint for suggesting subtasks for an existing task
router.post('/suggest-subtasks/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const lower = task.title.toLowerCase();
    let subtasks: { title: string; completed: boolean }[] = [];
    
    if (lower.includes('presentation') || lower.includes('ppt') || lower.includes('slides')) {
      subtasks = [
        { title: 'Research & gather content', completed: false },
        { title: 'Create slide structure', completed: false },
        { title: 'Design slides', completed: false },
        { title: 'Add visuals & charts', completed: false },
        { title: 'Rehearse presentation', completed: false },
      ];
    } else if (lower.includes('report') || lower.includes('document') || lower.includes('write')) {
      subtasks = [
        { title: 'Outline the document', completed: false },
        { title: 'Draft first version', completed: false },
        { title: 'Review and edit', completed: false },
        { title: 'Final proofreading', completed: false },
      ];
    } else if (lower.includes('meeting') || lower.includes('call')) {
      subtasks = [
        { title: 'Prepare agenda', completed: false },
        { title: 'Gather relevant materials', completed: false },
        { title: 'Take notes during meeting', completed: false },
        { title: 'Send follow-up summary', completed: false },
      ];
    } else {
      subtasks = [
        { title: 'Phase 1: Analysis & Planning', completed: false },
        { title: 'Phase 2: Execution', completed: false },
        { title: 'Phase 3: Review & Validation', completed: false },
      ];
    }

    task.subtasks = subtasks;
    await task.save();

    res.json(task);
  } catch (error) {
    res.status(500).json({ message: 'AI Processing Error' });
  }
});

// AI productivity insights
router.get('/insights', async (req, res) => {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const totalLastWeek = await Task.countDocuments({ createdAt: { $gte: sevenDaysAgo } });
    const completedLastWeek = await Task.countDocuments({ 
      completedAt: { $gte: sevenDaysAgo }, 
      status: 'completed' 
    });
    const missedLastWeek = await Task.countDocuments({
      status: 'pending',
      dueDate: { $lt: now, $gte: sevenDaysAgo }
    });
    
    const insights: string[] = [];
    
    if (completedLastWeek === 0 && totalLastWeek > 0) {
      insights.push("⚠️ You haven't completed any tasks this week. Try breaking tasks into smaller steps!");
    } else if (totalLastWeek > 0) {
      const rate = Math.round((completedLastWeek / totalLastWeek) * 100);
      if (rate >= 80) {
        insights.push(`🌟 Excellent! You completed ${rate}% of your tasks this week. Keep it up!`);
      } else if (rate >= 50) {
        insights.push(`✅ Good progress! ${rate}% completion rate this week. Push for 80%!`);
      } else {
        insights.push(`📈 You're at ${rate}% completion. Try scheduling focused work blocks.`);
      }
    }
    
    if (missedLastWeek > 3) {
      insights.push("⏰ You've missed several deadlines. Consider using the Pomodoro timer to focus.");
    }
    
    const highPriorityPending = await Task.countDocuments({ 
      priority: 'high', 
      status: 'pending',
      dueDate: { $gte: now }
    });
    if (highPriorityPending > 0) {
      insights.push(`🔥 You have ${highPriorityPending} high-priority task(s) pending. Tackle them first!`);
    }

    if (insights.length === 0) {
      insights.push("🎯 Start adding tasks to track your productivity and get AI insights!");
    }
    
    res.json({ insights, stats: { totalLastWeek, completedLastWeek, missedLastWeek } });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// AI deadline prediction based on task title + category
router.post('/predict-deadline', async (req, res) => {
  try {
    const { title, category } = req.body;
    const lower = (title + ' ' + (category || '')).toLowerCase();

    const now = new Date();
    let predictedDate = new Date(now);
    let confidence = 'medium';
    let reasoning = '';

    // Keyword-based deadline prediction
    if (lower.includes('exam') || lower.includes('test') || lower.includes('quiz')) {
      predictedDate.setDate(now.getDate() + 7);
      confidence = 'high';
      reasoning = 'Exams typically require 1 week preparation time';
    } else if (lower.includes('project') || lower.includes('assignment')) {
      predictedDate.setDate(now.getDate() + 14);
      confidence = 'medium';
      reasoning = 'Projects typically take 1–2 weeks to complete';
    } else if (lower.includes('presentation') || lower.includes('slides') || lower.includes('ppt')) {
      predictedDate.setDate(now.getDate() + 3);
      confidence = 'high';
      reasoning = 'Presentations typically need 2–4 days preparation';
    } else if (lower.includes('report') || lower.includes('essay') || lower.includes('write')) {
      predictedDate.setDate(now.getDate() + 5);
      confidence = 'medium';
      reasoning = 'Writing tasks usually take 4–6 days';
    } else if (lower.includes('meeting') || lower.includes('call') || lower.includes('interview')) {
      predictedDate.setDate(now.getDate() + 1);
      predictedDate.setHours(10, 0, 0, 0);
      confidence = 'high';
      reasoning = 'Meetings are typically scheduled within 1–2 days';
    } else if (lower.includes('read') || lower.includes('review') || lower.includes('check')) {
      predictedDate.setDate(now.getDate() + 2);
      confidence = 'medium';
      reasoning = 'Review tasks typically take 1–2 days';
    } else if (lower.includes('buy') || lower.includes('purchase') || lower.includes('shop')) {
      predictedDate.setDate(now.getDate() + 1);
      confidence = 'medium';
      reasoning = 'Shopping tasks can usually be done tomorrow';
    } else if (category === 'Health') {
      predictedDate.setDate(now.getDate() + 3);
      confidence = 'low';
      reasoning = 'Health tasks benefit from being scheduled soon';
    } else if (category === 'Finance') {
      // Find end of month
      predictedDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      confidence = 'medium';
      reasoning = 'Financial tasks are typically due at month-end';
    } else {
      predictedDate.setDate(now.getDate() + 3);
      confidence = 'low';
      reasoning = 'General tasks typically take 2–4 days';
    }

    predictedDate.setHours(predictedDate.getHours() === 0 ? 17 : predictedDate.getHours(), 0, 0, 0);

    res.json({
      predictedDeadline: predictedDate.toISOString(),
      confidence,
      reasoning,
    });
  } catch (error) {
    res.status(500).json({ message: 'AI Prediction Error' });
  }
});

export default router;

// AI Daily Planner — POST /api/ai/daily-plan
router.post('/daily-plan', async (req, res) => {
  try {
    const { tasks } = req.body;
    if (!tasks || !Array.isArray(tasks)) return res.status(400).json({ message: 'tasks array required' });

    const now = new Date();

    // Estimate duration per task title
    const estimateDuration = (title: string): number => {
      const l = title.toLowerCase();
      if (l.includes('meeting') || l.includes('call')) return 60;
      if (l.includes('presentation') || l.includes('demo')) return 120;
      if (l.includes('report') || l.includes('essay') || l.includes('write')) return 180;
      if (l.includes('review') || l.includes('check') || l.includes('read')) return 30;
      if (l.includes('email') || l.includes('reply')) return 20;
      return 45;
    };

    // Sort: high priority first, then by due date
    const sorted = [...tasks].sort((a: any, b: any) => {
      const pa = a.priority === 'high' ? 0 : a.priority === 'medium' ? 1 : 2;
      const pb = b.priority === 'high' ? 0 : b.priority === 'medium' ? 1 : 2;
      if (pa !== pb) return pa - pb;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });

    let cursor = new Date(now);
    cursor.setMinutes(0, 0, 0);
    cursor.setHours(cursor.getHours() + 1);

    const plan = sorted.map((t: any) => {
      const est = estimateDuration(t.title);
      const suggestedTime = cursor.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      cursor = new Date(cursor.getTime() + est * 60 * 1000 + 15 * 60 * 1000); // +15 min buffer
      return { ...t, estimatedMinutes: est, suggestedTime };
    });

    res.json({ plan, generatedAt: now.toISOString() });
  } catch (error) {
    res.status(500).json({ message: 'AI Planning Error' });
  }
});

// AI Suggest Habits — POST /api/ai/suggest-habits
router.post('/suggest-habits', async (req, res) => {
  try {
    const suggestions = [
      { name: 'Morning Meditation', emoji: '🧘', color: 'bg-purple-500', frequency: 'daily', reason: 'Reduces stress and sets a calm, focused tone for your morning.' },
      { name: 'Hydrate 2L Water', emoji: '💧', color: 'bg-sky-500', frequency: 'daily', reason: 'Keeps energy levels stable and supports healthy brain function.' },
      { name: 'Gratitude Journaling', emoji: '📝', color: 'bg-amber-500', frequency: 'daily', reason: 'Improves overall outlook and highlights daily positive moments.' },
      { name: '15-min Stretch', emoji: '🤸', color: 'bg-emerald-500', frequency: 'daily', reason: 'Increases circulation and relieves tension from long working sessions.' },
      { name: 'Read 10 Pages', emoji: '📚', color: 'bg-indigo-500', frequency: 'daily', reason: 'Builds long-term focus and expands your creative thinking.' },
      { name: 'Active Walk', emoji: '🚶', color: 'bg-rose-500', frequency: 'daily', reason: 'Clears mental blocks and gets your body moving daily.' }
    ];
    res.json({ suggestions });
  } catch (error) {
    res.status(500).json({ message: 'AI Habits Suggestion Error' });
  }
});

