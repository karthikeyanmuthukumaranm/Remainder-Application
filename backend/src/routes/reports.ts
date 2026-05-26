import express from 'express';
import Task from '../models/Task';

const router = express.Router();

// GET /api/reports/summary - full analytics summary for reports
router.get('/summary', async (req, res) => {
  try {
    const all = await Task.find({});
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Category distribution
    const categories: Record<string, number> = {};
    const categoryCompleted: Record<string, number> = {};
    all.forEach(task => {
      const cat = task.category || 'Uncategorized';
      categories[cat] = (categories[cat] || 0) + 1;
      if (task.status === 'completed') {
        categoryCompleted[cat] = (categoryCompleted[cat] || 0) + 1;
      }
    });

    // Day of week analysis
    const dayStats: Record<number, { created: number; completed: number }> = {};
    for (let i = 0; i < 7; i++) dayStats[i] = { created: 0, completed: 0 };
    all.forEach(task => {
      const day = new Date(task.dueDate).getDay();
      dayStats[day].created++;
      if (task.status === 'completed') dayStats[day].completed++;
    });

    // Weekly breakdown
    const weeklyData = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now);
      day.setDate(day.getDate() - i);
      const dayStart = new Date(day); dayStart.setHours(0,0,0,0);
      const dayEnd = new Date(day); dayEnd.setHours(23,59,59,999);
      const created = all.filter(t => new Date(t.dueDate) >= dayStart && new Date(t.dueDate) <= dayEnd).length;
      const completed = all.filter(t => t.status === 'completed' && new Date(t.dueDate) >= dayStart && new Date(t.dueDate) <= dayEnd).length;
      const missed = all.filter(t => t.status !== 'completed' && new Date(t.dueDate) < dayEnd && new Date(t.dueDate) >= dayStart).length;
      weeklyData.push({ date: day.toISOString().split('T')[0], created, completed, missed });
    }

    // Priority distribution
    const priorityDist = {
      high: all.filter(t => t.priority === 'high').length,
      medium: all.filter(t => t.priority === 'medium').length,
      low: all.filter(t => t.priority === 'low').length,
    };

    // Completion rate
    const total = all.length;
    const completed = all.filter(t => t.status === 'completed').length;
    const missed = all.filter(t => t.status === 'missed' || (t.status !== 'completed' && new Date(t.dueDate) < now)).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    res.json({
      total, completed, missed, completionRate,
      categories, categoryCompleted, priorityDist, weeklyData, dayStats,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// GET /api/reports/export - export all tasks as JSON
router.get('/export', async (req, res) => {
  try {
    const tasks = await Task.find({});
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="lumina-backup.json"');
    res.json({ exportedAt: new Date().toISOString(), tasks });
  } catch (error) {
    res.status(500).json({ message: 'Export Error' });
  }
});

export default router;
