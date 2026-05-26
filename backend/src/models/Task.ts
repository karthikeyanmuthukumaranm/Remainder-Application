import mongoose, { Schema, Document } from 'mongoose';

export interface IAttachment {
  name: string;
  type: string;
  data: string; // base64 encoded
}

export interface ISubtask {
  title: string;
  completed: boolean;
}

export interface ITask extends Document {
  title: string;
  description?: string;
  dueDate: Date;
  status: 'pending' | 'completed' | 'missed';
  priority: 'low' | 'medium' | 'high';
  reminders: string[];
  reminderIntervals: string[]; // e.g., ['1 day', '1 hour', '15 min']
  isSnoozed: boolean;
  snoozedUntil?: Date;
  notes?: string;
  subtasks: ISubtask[];
  repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';
  repeatInterval?: number; // for 'custom' — every N days
  category?: string;
  attachments: IAttachment[];
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema({
  name: { type: String, required: true },
  type: { type: String, required: true },
  data: { type: String, required: true },
}, { _id: false });

const SubtaskSchema = new Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
}, { _id: false });

const TaskSchema: Schema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  dueDate: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'completed', 'missed'], 
    default: 'pending' 
  },
  priority: { 
    type: String, 
    enum: ['low', 'medium', 'high'], 
    default: 'medium' 
  },
  reminders: [{ type: String }],
  reminderIntervals: [{ type: String }],
  isSnoozed: { type: Boolean, default: false },
  snoozedUntil: { type: Date },
  notes: { type: String },
  subtasks: [SubtaskSchema],
  repeat: { 
    type: String, 
    enum: ['none', 'daily', 'weekly', 'monthly', 'custom'], 
    default: 'none' 
  },
  repeatInterval: { type: Number },
  category: { type: String },
  attachments: [AttachmentSchema],
  completedAt: { type: Date },
}, {
  timestamps: true
});

export default mongoose.model<ITask>('Task', TaskSchema);
