import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Plan } from '../models/Plan.js';
import { Member } from '../models/Member.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Payment } from '../models/Payment.js';
import { Attendance } from '../models/Attendance.js';
import { Enquiry } from '../models/Enquiry.js';
import { Exercise } from '../models/Exercise.js';
import { WorkoutPlan } from '../models/WorkoutPlan.js';
import { DietPlan } from '../models/DietPlan.js';
import { ProgressLog } from '../models/ProgressLog.js';
import { GymClass } from '../models/GymClass.js';
import { Product } from '../models/Product.js';
import { StoreSale } from '../models/StoreSale.js';
import { Equipment } from '../models/Equipment.js';
import { Expense } from '../models/Expense.js';
import { Feedback } from '../models/Feedback.js';
import { CommunicationLog } from '../models/CommunicationLog.js';
import { GymSettings } from '../models/GymSettings.js';
import { AuditLog } from '../models/AuditLog.js';
import { StaffSalaryLog } from '../models/StaffSalaryLog.js';
import { addDaysIST, endOfDayIST, getISTDateString, startOfDayIST } from '../utils/time.js';
import { formatReceiptNumber } from '../utils/billing.js';

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
  'Diya', 'Ananya', 'Aadhya', 'Pari', 'Saanvi', 'Myra', 'Kavya', 'Riya', 'Nisha', 'Priya',
  'Rohan', 'Karan', 'Siddharth', 'Nikhil', 'Rahul', 'Vikram', 'Manish', 'Deepak', 'Suresh', 'Pranav',
  'Meera', 'Sneha', 'Pooja', 'Neha', 'Tanvi', 'Shreya', 'Aditi', 'Swati', 'Komal', 'Bhavna',
  'Harsh', 'Yash', 'Tushar', 'Gaurav', 'Dev', 'Kunal', 'Varun', 'Akash', 'Mayank', 'Abhishek',
];

const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Nair', 'Reddy', 'Iyer', 'Kulkarni', 'Gupta', 'Mehta', 'Singh',
  'Joshi', 'Chopra', 'Malhotra', 'Desai', 'Bansal', 'Kapoor', 'Rao', 'Pillai', 'Bhat', 'Agarwal',
];

async function seed() {
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB for seeding...');

  await Promise.all([
    User.deleteMany({}),
    Plan.deleteMany({}),
    Member.deleteMany({}),
    BillingCycle.deleteMany({}),
    Payment.deleteMany({}),
    Attendance.deleteMany({}),
    Enquiry.deleteMany({}),
    Exercise.deleteMany({}),
    WorkoutPlan.deleteMany({}),
    DietPlan.deleteMany({}),
    ProgressLog.deleteMany({}),
    GymClass.deleteMany({}),
    Product.deleteMany({}),
    StoreSale.deleteMany({}),
    Equipment.deleteMany({}),
    Expense.deleteMany({}),
    Feedback.deleteMany({}),
    CommunicationLog.deleteMany({}),
    GymSettings.deleteMany({}),
    AuditLog.deleteMany({}),
    StaffSalaryLog.deleteMany({}),
  ]);

  const now = new Date();
  const todayStart = startOfDayIST(now);

  // 1. Settings
  await GymSettings.create({
    key: 'default',
    gymName: 'IronPulse Fitness Studio',
    tagline: 'Strength • Conditioning • Recovery',
    phone: '+91 98450 11223',
    email: 'hello@ironpulse.in',
    address: '42 Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038',
    gstin: '29AABCI1234F1Z5',
    receiptPrefix: 'RCP',
    receiptNextSeq: 1200,
    invoiceNextSeq: 5200,
    storeReceiptNextSeq: 2200,
    holidays: [
      { date: '2026-01-26', name: 'Republic Day' },
      { date: '2026-08-15', name: 'Independence Day' },
    ],
  });

  // 2. Staff Accounts (1 per role + extra trainer)
  const owner = await User.create({
    name: 'Aditi',
    email: 'owner@ironpulse.in',
    phone: '+91 98450 00001',
    passwordHash: await bcrypt.hash('Admin@123', 10),
    role: 'owner',
    designation: 'Founder & Owner',
    shift: 'Full Day',
    salary: 0,
  });

  const manager = await User.create({
    name: 'Simran Kaur',
    email: 'manager@ironpulse.in',
    phone: '+91 98450 00002',
    passwordHash: await bcrypt.hash('Manager@123', 10),
    role: 'manager',
    designation: 'Club Manager',
    shift: 'Full Day',
    shiftStart: '07:00',
    shiftEnd: '19:00',
    salary: 55000,
    commissionRate: 5,
  });

  const receptionist = await User.create({
    name: 'Divya Menon',
    email: 'reception@ironpulse.in',
    phone: '+91 98450 00003',
    passwordHash: await bcrypt.hash('Reception@123', 10),
    role: 'receptionist',
    designation: 'Front Desk Executive',
    shift: 'Morning',
    shiftStart: '06:00',
    shiftEnd: '14:00',
    salary: 24000,
  });

  const trainer1 = await User.create({
    name: 'Vikram Rathore',
    email: 'trainer@ironpulse.in',
    phone: '+91 98450 00004',
    passwordHash: await bcrypt.hash('Trainer@123', 10),
    role: 'trainer',
    designation: 'Head Strength Coach',
    shift: 'Morning',
    shiftStart: '05:30',
    shiftEnd: '13:30',
    salary: 38000,
    commissionRate: 10,
  });

  const trainer2 = await User.create({
    name: 'Ananya Nair',
    email: 'ananya.coach@ironpulse.in',
    phone: '+91 98450 00005',
    passwordHash: await bcrypt.hash('Trainer@123', 10),
    role: 'trainer',
    designation: 'Functional & Mobility Coach',
    shift: 'Evening',
    shiftStart: '14:00',
    shiftEnd: '22:00',
    salary: 35000,
    commissionRate: 12,
  });

  // 3. Plans
  const plans = await Plan.insertMany([
    {
      name: 'Monthly Flex',
      description: 'Full gym floor access with locker and basic guidance',
      price: 2500,
      durationDays: 30,
      joiningFee: 500,
      discount: 0,
      discountType: 'flat',
      features: ['Full Gym Access', 'Locker & Shower', '1 Assessment Session'],
    },
    {
      name: 'Quarterly Pro',
      description: '3-month transformation pack with group classes',
      price: 6500,
      durationDays: 90,
      joiningFee: 500,
      discount: 500,
      discountType: 'flat',
      features: ['Full Gym Access', 'Unlimited Group Classes', 'Diet Template'],
    },
    {
      name: 'Half-Yearly Elite',
      description: '6-month commitment with bi-weekly progress tracking',
      price: 11500,
      durationDays: 180,
      joiningFee: 0,
      discount: 10,
      discountType: 'percent',
      features: ['All Group Classes', 'Bi-weekly BCA Check', 'Freeze up to 15 Days'],
    },
    {
      name: 'Annual Transformation',
      description: '12-month all-inclusive membership + PT starter pack',
      price: 19999,
      durationDays: 365,
      joiningFee: 0,
      discount: 1000,
      discountType: 'flat',
      features: ['All-Access Pass', 'Custom Workout & Diet', 'Freeze up to 30 Days', '4 PT Sessions'],
    },
  ]);

  // 4. 50 Members + Invoices + Payments + Attendance
  const memberPasswordHash = await bcrypt.hash('Member@123', 10);
  const createdMembers = [];
  let rcpCounter = 1001;
  let invCounter = 5001;

  for (let i = 0; i < 50; i++) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[i % LAST_NAMES.length];
    const name = `${first} ${last}`;
    const memberCode = `IP-${String(i + 1).padStart(4, '0')}`;
    const phone = `+91 98${String(10000000 + i * 13791).slice(0, 8)}`;
    const email = i === 0 ? 'member@ironpulse.in' : `${first.toLowerCase()}.${last.toLowerCase()}${i + 1}@example.in`;
    const plan = plans[i % plans.length];
    const trainer = i % 2 === 0 ? trainer1._id : trainer2._id;

    // Distribute statuses cleanly:
    // 0..29 active (30), 30..36 expiring in 1..6 days (7), 37..42 expired (6), 43..46 frozen (4), 47..49 inactive (3)
    let status = 'active';
    let startDate = addDaysIST(todayStart, -20 - (i % 40));
    let expiryDate = endOfDayIST(addDaysIST(startDate, plan.durationDays));

    if (i >= 30 && i <= 36) {
      // Expiring within 1-6 days
      const daysLeft = (i - 29);
      expiryDate = endOfDayIST(addDaysIST(todayStart, daysLeft));
      startDate = addDaysIST(expiryDate, -plan.durationDays);
      status = 'active';
    } else if (i >= 37 && i <= 42) {
      expiryDate = endOfDayIST(addDaysIST(todayStart, -(i - 35)));
      startDate = addDaysIST(expiryDate, -plan.durationDays);
      status = 'expired';
    } else if (i >= 43 && i <= 46) {
      expiryDate = endOfDayIST(addDaysIST(todayStart, 25));
      status = 'frozen';
    } else if (i >= 47) {
      expiryDate = endOfDayIST(addDaysIST(todayStart, -30));
      status = 'inactive';
    }

    const member = await Member.create({
      memberCode,
      name,
      phone,
      email,
      gender: i % 3 === 0 ? 'Female' : 'Male',
      address: `${10 + i}, HSR Layout Sector ${1 + (i % 7)}, Bengaluru`,
      qrCodeToken: `IPQR-${memberCode}-${crypto.randomBytes(4).toString('hex')}`,
      planId: plan._id,
      assignedTrainer: trainer,
      startDate,
      expiryDate,
      status,
      frozenUntil: status === 'frozen' ? addDaysIST(todayStart, 7) : null,
      healthNotes: {
        bloodGroup: ['O+', 'A+', 'B+', 'AB+'][i % 4],
        fitnessGoal: ['Muscle Gain', 'Fat Loss', 'Strength', 'Endurance'][i % 4],
        medicalConditions: i % 10 === 0 ? 'Mild knee stiffness' : '',
        emergencyContactName: `Parent/Spouse of ${first}`,
        emergencyContactPhone: `+91 97${String(20000000 + i * 9123).slice(0, 8)}`,
      },
      communicationPrefs: {
        whatsappOptOut: i === 5, // Member #6 opted out of WhatsApp for demo
        smsOptOut: false,
        emailOptOut: false,
      },
    });

    if (i === 0) {
      const portalUser = await User.create({
        name,
        email: 'member@ironpulse.in',
        phone,
        passwordHash: memberPasswordHash,
        role: 'member',
        memberProfile: member._id,
      });
      member.userId = portalUser._id;
      await member.save();
    }

    createdMembers.push(member);

    // Billing cycle & payments
    const discountAmt =
      plan.discountType === 'percent' ? Math.round((plan.price * plan.discount) / 100) : plan.discount || 0;
    const totalPayable = Math.max(0, plan.price + (plan.joiningFee || 0) - discountAmt);

    // Every 5th member has partial due
    const hasDue = i % 5 === 2 && status !== 'inactive';
    const paidAmount = hasDue ? Math.round(totalPayable * 0.6) : totalPayable;
    const dueAmount = totalPayable - paidAmount;

    const invoice = await BillingCycle.create({
      invoiceNumber: formatReceiptNumber('INV', invCounter++),
      memberId: member._id,
      planId: plan._id,
      planName: plan.name,
      type: 'new',
      basePrice: plan.price,
      joiningFee: plan.joiningFee || 0,
      discountAmount: discountAmt,
      totalPayable,
      paidAmount,
      dueAmount,
      status: dueAmount === 0 ? 'paid' : 'partial',
      startDate,
      expiryDate,
      createdBy: receptionist._id,
    });

    member.currentCycleTotal = totalPayable;
    member.currentCyclePaid = paidAmount;
    member.currentCycleDue = dueAmount;
    await member.save();

    // Spread payment dates across last 5 months + current month for dashboard trend
    const payDate = i < 20 ? addDaysIST(now, -(i % 5) * 28) : addDaysIST(now, -(i % 12));
    const method = ['upi', 'cash', 'card'][i % 3];

    if (paidAmount > 0) {
      await Payment.create({
        receiptNumber: formatReceiptNumber('RCP', rcpCounter++, payDate),
        memberId: member._id,
        invoiceId: invoice._id,
        amountPaid: paidAmount,
        method,
        paymentDate: payDate,
        referenceId: method === 'upi' ? `UPI${2026000 + i}` : '',
        receivedBy: receptionist._id,
        notes: `${plan.name} enrollment`,
      });
    }

    // Create 1 cancelled payment example on member #4 to demonstrate audit compliance
    if (i === 3) {
      await Payment.create({
        receiptNumber: formatReceiptNumber('RCP', rcpCounter++),
        memberId: member._id,
        invoiceId: invoice._id,
        amountPaid: 500,
        method: 'upi',
        paymentDate: addDaysIST(now, -2),
        status: 'cancelled',
        cancelReason: 'Duplicate UPI entry corrected by front desk',
        cancelledAt: addDaysIST(now, -2),
        cancelledBy: manager._id,
        receivedBy: receptionist._id,
      });
    }
  }

  // 5. Attendance across last 7 days + today
  const attDocs = [];
  for (let d = 0; d < 7; d++) {
    const dayDate = addDaysIST(now, -d);
    const dateStr = getISTDateString(dayDate);
    const countForDay = d === 0 ? 18 : 12 + (d % 5);
    for (let k = 0; k < countForDay; k++) {
      const m = createdMembers[(d * 7 + k) % 36];
      attDocs.push({
        subjectType: 'member',
        memberId: m._id,
        checkInTime: new Date(startOfDayIST(dayDate).getTime() + (6 + (k % 13)) * 3600 * 1000),
        dateString: dateStr,
        method: k % 3 === 0 ? 'qr' : 'manual',
        statusAtCheckIn: k % 10 === 9 ? 'expiring_soon' : 'active',
        markedBy: receptionist._id,
      });
    }
  }
  await Attendance.insertMany(attDocs);

  // 6. Enquiries
  await Enquiry.insertMany([
    {
      name: 'Kabir Bedi',
      phone: '+91 99001 11223',
      email: 'kabir@example.in',
      source: 'Instagram',
      interestedPlan: plans[1]._id,
      followUpDate: addDaysIST(now, 1),
      trialDate: addDaysIST(now, 2),
      status: 'Trial Scheduled',
      notes: 'Interested in evening strength batch',
      assignedTo: receptionist._id,
    },
    {
      name: 'Nandini Iyer',
      phone: '+91 99001 44556',
      source: 'Walk-in',
      interestedPlan: plans[2]._id,
      followUpDate: now,
      status: 'Contacted',
      notes: 'Looking for fat loss + yoga classes',
      assignedTo: receptionist._id,
    },
    {
      name: 'Raghav Menon',
      phone: '+91 99001 77889',
      source: 'Google',
      interestedPlan: plans[0]._id,
      status: 'New',
      followUpDate: addDaysIST(now, 1),
      assignedTo: receptionist._id,
    },
  ]);

  // 7. Exercises, Workout Plans & Diet Plans
  const exercises = await Exercise.insertMany([
    { name: 'Barbell Bench Press', muscleGroup: 'Chest', equipment: 'Barbell', difficulty: 'Intermediate', instructions: 'Retract shoulder blades, lower bar to mid-chest.' },
    { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', equipment: 'Dumbbell', difficulty: 'Beginner', instructions: '30-degree bench angle, controlled eccentric.' },
    { name: 'Lat Pulldown', muscleGroup: 'Back', equipment: 'Cable Machine', difficulty: 'Beginner', instructions: 'Pull bar toward upper chest without swinging.' },
    { name: 'Barbell Squat', muscleGroup: 'Legs', equipment: 'Barbell', difficulty: 'Intermediate', instructions: 'Brace core, break at hips and knees.' },
    { name: 'Romanian Deadlift', muscleGroup: 'Legs', equipment: 'Barbell', difficulty: 'Intermediate', instructions: 'Hinge at hips keeping back neutral.' },
    { name: 'Overhead Shoulder Press', muscleGroup: 'Shoulders', equipment: 'Dumbbell', difficulty: 'Beginner', instructions: 'Press overhead without hyperextending lower back.' },
    { name: 'Plank Hold', muscleGroup: 'Core', equipment: 'Bodyweight', difficulty: 'Beginner', instructions: 'Keep glutes engaged and spine straight.' },
    { name: 'Treadmill HIIT Intervals', muscleGroup: 'Cardio', equipment: 'Treadmill', difficulty: 'Intermediate', instructions: '30s sprint / 60s brisk walk.' },
  ]);

  const workoutTemplate = await WorkoutPlan.create({
    title: '4-Day Upper / Lower Strength Split',
    goal: 'Strength & Hypertrophy',
    level: 'Intermediate',
    isTemplate: true,
    trainerId: trainer1._id,
    days: [
      {
        dayName: 'Day 1 - Upper Push/Pull',
        focus: 'Chest, Back & Shoulders',
        exercises: [
          { exerciseId: exercises[0]._id, name: 'Barbell Bench Press', sets: 4, reps: '8-10', restSeconds: 90 },
          { exerciseId: exercises[2]._id, name: 'Lat Pulldown', sets: 3, reps: '10-12', restSeconds: 60 },
          { exerciseId: exercises[5]._id, name: 'Overhead Shoulder Press', sets: 3, reps: '10', restSeconds: 75 },
        ],
      },
      {
        dayName: 'Day 2 - Lower & Core',
        focus: 'Quads, Hamstrings & Core',
        exercises: [
          { exerciseId: exercises[3]._id, name: 'Barbell Squat', sets: 4, reps: '6-8', restSeconds: 120 },
          { exerciseId: exercises[4]._id, name: 'Romanian Deadlift', sets: 3, reps: '10', restSeconds: 90 },
          { exerciseId: exercises[6]._id, name: 'Plank Hold', sets: 3, reps: '45 sec', restSeconds: 45 },
        ],
      },
    ],
  });

  // Assign workout to Aarav Sharma (member@ironpulse.in)
  await WorkoutPlan.create({
    title: workoutTemplate.title,
    goal: workoutTemplate.goal,
    level: workoutTemplate.level,
    isTemplate: false,
    memberId: createdMembers[0]._id,
    trainerId: trainer1._id,
    days: workoutTemplate.days,
  });

  const dietTemplate = await DietPlan.create({
    title: 'High-Protein Indian Lean Bulk',
    goal: 'Muscle Gain',
    dietType: 'Eggetarian',
    isTemplate: true,
    trainerId: trainer1._id,
    dailyCalories: 2450,
    macros: { proteinG: 150, carbsG: 270, fatsG: 70 },
    waterLiters: 4,
    meals: [
      { slot: 'Breakfast', time: '08:00 AM', items: '4 Egg Whites + 2 Whole Eggs + 60g Masala Oats', calories: 520, proteinG: 36 },
      { slot: 'Lunch', time: '01:30 PM', items: '150g Paneer Bhurji + 2 Multigrain Roti + Curd + Salad', calories: 740, proteinG: 38 },
      { slot: 'Post-Workout', time: '06:30 PM', items: '1 Scoop Whey Isolate + 1 Banana', calories: 230, proteinG: 26 },
      { slot: 'Dinner', time: '08:30 PM', items: 'Soya Chunks Pulao + Stir-fried Broccoli & Bell Peppers', calories: 640, proteinG: 38 },
    ],
  });

  await DietPlan.create({
    title: dietTemplate.title,
    goal: dietTemplate.goal,
    dietType: dietTemplate.dietType,
    isTemplate: false,
    memberId: createdMembers[0]._id,
    trainerId: trainer1._id,
    dailyCalories: dietTemplate.dailyCalories,
    macros: dietTemplate.macros,
    waterLiters: dietTemplate.waterLiters,
    meals: dietTemplate.meals,
  });

  // 8. Progress Logs for Aarav Sharma (IP-0001)
  await ProgressLog.insertMany([
    { memberId: createdMembers[0]._id, recordedBy: trainer1._id, date: addDaysIST(now, -45), weightKg: 78.4, heightCm: 176, bmi: 25.3, waistCm: 88, chestCm: 99, notes: 'Baseline check' },
    { memberId: createdMembers[0]._id, recordedBy: trainer1._id, date: addDaysIST(now, -30), weightKg: 76.9, heightCm: 176, bmi: 24.8, waistCm: 86, chestCm: 100, notes: 'Good consistency' },
    { memberId: createdMembers[0]._id, recordedBy: trainer1._id, date: addDaysIST(now, -15), weightKg: 75.5, heightCm: 176, bmi: 24.4, waistCm: 84.5, chestCm: 101, notes: 'Strength improving' },
    { memberId: createdMembers[0]._id, recordedBy: trainer1._id, date: addDaysIST(now, -2), weightKg: 74.6, heightCm: 176, bmi: 24.1, waistCm: 83, chestCm: 101.5, notes: 'On track for target' },
  ]);

  // 9. Classes (including 1 full class with waitlist!)
  await GymClass.insertMany([
    {
      title: 'Morning HIIT Torch',
      category: 'HIIT',
      trainerId: trainer1._id,
      startTime: new Date(todayStart.getTime() + 24 * 3600 * 1000 + 7 * 3600 * 1000),
      durationMinutes: 45,
      room: 'Turf Zone',
      capacity: 12,
      bookings: [{ memberId: createdMembers[0]._id, status: 'confirmed' }, { memberId: createdMembers[1]._id, status: 'confirmed' }],
    },
    {
      title: 'Power Yoga & Mobility',
      category: 'Yoga',
      trainerId: trainer2._id,
      startTime: new Date(todayStart.getTime() + 24 * 3600 * 1000 + 18 * 3600 * 1000),
      durationMinutes: 60,
      room: 'Zen Studio',
      capacity: 2,
      bookings: [{ memberId: createdMembers[2]._id, status: 'confirmed' }, { memberId: createdMembers[3]._id, status: 'confirmed' }],
      waitlist: [{ memberId: createdMembers[4]._id }],
    },
    {
      title: 'Barbell Club Strength',
      category: 'Strength',
      trainerId: trainer1._id,
      startTime: new Date(todayStart.getTime() + 48 * 3600 * 1000 + 8 * 3600 * 1000),
      durationMinutes: 60,
      room: 'Main Floor',
      capacity: 10,
      bookings: [{ memberId: createdMembers[1]._id, status: 'confirmed' }],
    },
  ]);

  // 10. Store Products & Sales
  const products = await Product.insertMany([
    { name: 'Whey Isolate Chocolate 2kg', sku: 'SUP-WHY-01', category: 'Supplements', price: 5499, costPrice: 4100, stock: 14, lowStockThreshold: 5, unit: 'tubs' },
    { name: 'Micronized Creatine 250g', sku: 'SUP-CRE-02', category: 'Supplements', price: 999, costPrice: 650, stock: 3, lowStockThreshold: 5, unit: 'jars' },
    { name: 'Pre-Workout Berry Blast', sku: 'SUP-PRE-03', category: 'Supplements', price: 1899, costPrice: 1250, stock: 2, lowStockThreshold: 4, unit: 'jars' },
    { name: 'IronPulse Dry-Fit Tee', sku: 'APP-TEE-01', category: 'Apparel', price: 799, costPrice: 400, stock: 25, lowStockThreshold: 6, unit: 'pcs' },
    { name: 'BCAA Cold Drink (500ml)', sku: 'BEV-BCA-01', category: 'Beverages', price: 180, costPrice: 95, stock: 40, lowStockThreshold: 10, unit: 'bottles' },
  ]);

  await StoreSale.create({
    receiptNumber: 'STR-2026-2001',
    memberId: createdMembers[0]._id,
    customerName: createdMembers[0].name,
    items: [
      { productId: products[0]._id, name: products[0].name, qty: 1, unitPrice: 5499, lineTotal: 5499 },
      { productId: products[4]._id, name: products[4].name, qty: 2, unitPrice: 180, lineTotal: 360 },
    ],
    totalAmount: 5859,
    method: 'upi',
    soldBy: receptionist._id,
    saleDate: addDaysIST(now, -2),
  });

  // 11. Equipment
  await Equipment.insertMany([
    { name: 'Commercial Treadmill Pro #1', assetCode: 'EQ-TRD-01', category: 'Cardio', brand: 'Matrix', purchaseCost: 185000, lastServiceDate: addDaysIST(now, -45), nextServiceDate: addDaysIST(now, 15), status: 'Operational', location: 'Cardio Deck' },
    { name: 'Commercial Treadmill Pro #2', assetCode: 'EQ-TRD-02', category: 'Cardio', brand: 'Matrix', purchaseCost: 185000, lastServiceDate: addDaysIST(now, -90), nextServiceDate: addDaysIST(now, 2), status: 'Needs Service', location: 'Cardio Deck', serviceLogs: [{ date: addDaysIST(now, -90), type: 'Service', cost: 2500, technician: 'Kiran Tech', notes: 'Belt lubrication & motor check' }] },
    { name: 'Olympic Power Rack #1', assetCode: 'EQ-RCK-01', category: 'Strength', brand: 'Rogue India', purchaseCost: 95000, lastServiceDate: addDaysIST(now, -20), nextServiceDate: addDaysIST(now, 70), status: 'Operational', location: 'Strength Zone' },
    { name: 'Functional Cable Crossover', assetCode: 'EQ-CBL-01', category: 'Machines', brand: 'LifeFitness', purchaseCost: 210000, lastServiceDate: addDaysIST(now, -10), nextServiceDate: addDaysIST(now, 50), status: 'Under Repair', location: 'Main Floor', serviceLogs: [{ date: addDaysIST(now, -1), type: 'Repair', cost: 4200, technician: 'Suresh Repairs', notes: 'Left pulley cable replacement ordered' }] },
  ]);

  // 12. Expenses
  await Expense.insertMany([
    { title: 'Monthly Studio Rent - Indiranagar', category: 'Rent', amount: 85000, date: addDaysIST(now, -10), vendor: 'Prestige Spaces', paymentMethod: 'bank_transfer', createdBy: owner._id },
    { title: 'BESCOM Commercial Electricity', category: 'Utilities', amount: 18500, date: addDaysIST(now, -6), vendor: 'BESCOM', paymentMethod: 'upi', createdBy: manager._id },
    { title: 'Equipment Pulley Maintenance', category: 'Maintenance', amount: 4200, date: addDaysIST(now, -1), vendor: 'Suresh Repairs', paymentMethod: 'cash', createdBy: manager._id },
  ]);

  // 13. Feedback & Communications & Audit
  await Feedback.insertMany([
    { memberId: createdMembers[0]._id, category: 'Trainer', rating: 5, subject: 'Great morning coaching!', message: 'Coach Vikram always checks barbell form carefully.', status: 'Resolved', response: 'Thank you Aarav! Shared with Vikram.', respondedBy: manager._id, respondedAt: addDaysIST(now, -1) },
    { memberId: createdMembers[2]._id, category: 'Equipment', rating: 4, subject: 'Cable crossover pulley noise', message: 'Left side cable feels slightly tight.', status: 'In Progress', response: 'Technician scheduled replacement.', respondedBy: manager._id, respondedAt: now },
  ]);

  await CommunicationLog.create({
    type: 'reminder',
    channel: 'whatsapp',
    recipientMemberId: createdMembers[30]._id,
    recipientName: createdMembers[30].name,
    recipientContact: createdMembers[30].phone,
    message: `Hi ${createdMembers[30].name}, your IronPulse plan expires soon.`,
    status: 'test_sent',
    isTestMode: true,
    sentBy: receptionist._id,
  });

  await StaffSalaryLog.create({
    staffId: trainer1._id,
    month: getISTDateString(now).slice(0, 7),
    baseSalary: 38000,
    commissionAmount: 4500,
    bonus: 0,
    deductions: 0,
    netPaid: 42500,
    method: 'bank_transfer',
    paidBy: owner._id,
  });

  await AuditLog.create({
    actorId: owner._id,
    actorName: owner.name,
    actorRole: owner.role,
    action: 'DATABASE_SEEDED',
    entityType: 'System',
    details: { members: 50, plans: plans.length },
  });

  console.log('Seed complete: 50 members, 5 role logins, plans, payments, workouts, diets, classes, store, equipment & expenses.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
