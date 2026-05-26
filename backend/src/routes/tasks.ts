import express from 'express';
import Task from '../models/Task';

const router = express.Router();

// Get all tasks
router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find().sort({ dueDate: 1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// Get aggregated stats for analytics
router.get('/stats', async (req, res) => {
  try {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    // Last 7 days data
    const weeklyData: { day: string; completed: number; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
      const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59);
      
      const total = await Task.countDocuments({ dueDate: { $gte: dayStart, $lte: dayEnd } });
      const completed = await Task.countDocuments({ 
        dueDate: { $gte: dayStart, $lte: dayEnd }, 
        status: 'completed' 
      });
      
      weeklyData.push({
        day: day.toLocaleDateString('en-US', { weekday: 'short' }),
        completed,
        total,
      });
    }

    const totalTasks = await Task.countDocuments();
    const completedTasks = await Task.countDocuments({ status: 'completed' });
    const pendingTasks = await Task.countDocuments({ 
      status: 'pending', 
      dueDate: { $gte: now } 
    });
    const missedTasks = await Task.countDocuments({ 
      $or: [
        { status: 'missed' },
        { status: 'pending', dueDate: { $lt: now } }
      ]
    });
    const todayTasks = await Task.countDocuments({
      dueDate: { $gte: startOfDay, $lte: endOfDay },
      status: { $ne: 'completed' }
    });
    const todayCompleted = await Task.countDocuments({
      completedAt: { $gte: startOfDay, $lte: endOfDay }
    });

    // Priority breakdown
    const highPriority = await Task.countDocuments({ priority: 'high', status: { $ne: 'completed' } });
    const mediumPriority = await Task.countDocuments({ priority: 'medium', status: { $ne: 'completed' } });
    const lowPriority = await Task.countDocuments({ priority: 'low', status: { $ne: 'completed' } });

    res.json({
      totalTasks,
      completedTasks,
      pendingTasks,
      missedTasks,
      todayTasks,
      todayCompleted,
      completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      weeklyData,
      priorityBreakdown: {
        high: highPriority,
        medium: mediumPriority,
        low: lowPriority,
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// Create a new task
router.post('/', async (req, res) => {
  try {
    const newTask = new Task(req.body);
    const savedTask = await newTask.save();
    res.status(201).json(savedTask);
  } catch (error) {
    res.status(400).json({ message: 'Invalid data' });
  }
});

// Update a task
router.put('/:id', async (req, res) => {
  try {
    const updateData = { ...req.body };
    
    // If marking as completed, set completedAt
    if (updateData.status === 'completed') {
      updateData.completedAt = new Date();
    }

    const updatedTask = await Task.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!updatedTask) return res.status(404).json({ message: 'Task not found' });

    // Handle repeat logic: if task is repeated and now completed, create next occurrence
    if (updatedTask.status === 'completed' && updatedTask.repeat !== 'none') {
      const nextDueDate = new Date(updatedTask.dueDate);
      
      if (updatedTask.repeat === 'daily') {
        nextDueDate.setDate(nextDueDate.getDate() + 1);
      } else if (updatedTask.repeat === 'weekly') {
        nextDueDate.setDate(nextDueDate.getDate() + 7);
      } else if (updatedTask.repeat === 'monthly') {
        nextDueDate.setMonth(nextDueDate.getMonth() + 1);
      } else if (updatedTask.repeat === 'custom' && updatedTask.repeatInterval) {
        nextDueDate.setDate(nextDueDate.getDate() + updatedTask.repeatInterval);
      }

      // Only create future repeat if next due date is in the future
      if (nextDueDate.getTime() > Date.now()) {
        const nextTask = new Task({
          title: updatedTask.title,
          description: updatedTask.description,
          dueDate: nextDueDate,
          priority: updatedTask.priority,
          status: 'pending',
          repeat: updatedTask.repeat,
          repeatInterval: updatedTask.repeatInterval,
          reminderIntervals: updatedTask.reminderIntervals,
          category: updatedTask.category,
          subtasks: updatedTask.subtasks.map(s => ({ title: s.title, completed: false })),
          notes: updatedTask.notes,
        });
        await nextTask.save();
      }
    }

    res.json(updatedTask);
  } catch (error) {
    res.status(400).json({ message: 'Invalid data' });
  }
});

// Snooze a task
router.post('/:id/snooze', async (req, res) => {
  try {
    const { minutes } = req.body;
    const snoozedUntil = new Date(Date.now() + (minutes || 15) * 60 * 1000);
    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id, 
      { isSnoozed: true, snoozedUntil }, 
      { new: true }
    );
    if (!updatedTask) return res.status(404).json({ message: 'Task not found' });
    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// Delete a task
router.delete('/:id', async (req, res) => {
  try {
    const deletedTask = await Task.findByIdAndDelete(req.params.id);
    if (!deletedTask) return res.status(404).json({ message: 'Task not found' });
    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

export default router;
