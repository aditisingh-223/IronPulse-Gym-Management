import mongoose from 'mongoose';

const workoutExerciseSchema = new mongoose.Schema(
  {
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', default: null },
    name: { type: String, required: true },
    sets: { type: Number, default: 3 },
    reps: { type: String, default: '10-12' },
    restSeconds: { type: Number, default: 60 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const workoutDaySchema = new mongoose.Schema(
  {
    dayName: { type: String, required: true },
    focus: { type: String, default: '' },
    exercises: [workoutExerciseSchema],
  },
  { _id: false }
);

const workoutPlanSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    goal: { type: String, default: 'General Fitness' },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    isTemplate: { type: Boolean, default: false, index: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null, index: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    days: [workoutDaySchema],
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const WorkoutPlan = mongoose.model('WorkoutPlan', workoutPlanSchema);
