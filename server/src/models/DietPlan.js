import mongoose from 'mongoose';

const mealSchema = new mongoose.Schema(
  {
    slot: { type: String, required: true }, // e.g., Breakfast, Lunch, Pre-Workout
    time: { type: String, default: '08:00 AM' },
    items: { type: String, required: true },
    calories: { type: Number, default: 0 },
    proteinG: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const dietPlanSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    goal: { type: String, default: 'Maintenance' },
    dietType: {
      type: String,
      enum: ['Veg', 'Non-Veg', 'Eggetarian', 'Vegan', 'Keto'],
      default: 'Veg',
    },
    isTemplate: { type: Boolean, default: false, index: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null, index: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    dailyCalories: { type: Number, default: 2000 },
    macros: {
      proteinG: { type: Number, default: 120 },
      carbsG: { type: Number, default: 220 },
      fatsG: { type: Number, default: 60 },
    },
    waterLiters: { type: Number, default: 3.5 },
    meals: [mealSchema],
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const DietPlan = mongoose.model('DietPlan', dietPlanSchema);
