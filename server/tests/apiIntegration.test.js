import fs from 'fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { Plan } from '../src/models/Plan.js';
import { Member } from '../src/models/Member.js';
import { GymSettings } from '../src/models/GymSettings.js';
import { addDaysIST, endOfDayIST, getISTDateString, startOfDayIST } from '../src/utils/time.js';

let mongod;
let planId;
let trainerId;
let member1Id;
let member2Id;

async function loginAs(email, password) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  expect(res.headers['set-cookie']?.join(' ')).toContain('HttpOnly');
  return agent;
}

describe('API Integration: Auth, Permissions, Receipts, Renewals & Classes', () => {
  beforeAll(async () => {
    const systemBinary = fs.existsSync('/opt/homebrew/bin/mongod') ? '/opt/homebrew/bin/mongod' : undefined;
    mongod = await MongoMemoryServer.create({
      ...(systemBinary ? { binary: { systemBinary } } : {}),
    });
    await mongoose.connect(mongod.getUri());

    await GymSettings.create({ key: 'default', gymName: 'Test Gym', receiptPrefix: 'RCP', receiptNextSeq: 100 });

    const passHash = await bcrypt.hash('Pass@123', 10);
    await User.create({ name: 'Owner User', email: 'owner@test.in', passwordHash: passHash, role: 'owner' });
    await User.create({ name: 'Reception User', email: 'reception@test.in', passwordHash: passHash, role: 'receptionist' });
    const trainer = await User.create({ name: 'Trainer User', email: 'trainer@test.in', passwordHash: passHash, role: 'trainer' });
    trainerId = trainer._id;

    const plan = await Plan.create({ name: 'Monthly Test', price: 2000, durationDays: 30, joiningFee: 500 });
    planId = plan._id;

    const m1 = await Member.create({
      memberCode: 'IP-9001',
      name: 'Member One',
      phone: '9800000001',
      email: 'm1@test.in',
      qrCodeToken: 'IPQR-TEST-1',
      planId,
      assignedTrainer: trainerId,
      startDate: startOfDayIST(new Date()),
      expiryDate: endOfDayIST(addDaysIST(new Date(), 10)),
      status: 'active',
    });
    member1Id = m1._id;

    const m1User = await User.create({
      name: 'Member One',
      email: 'm1@test.in',
      passwordHash: passHash,
      role: 'member',
      memberProfile: m1._id,
    });
    m1.userId = m1User._id;
    await m1.save();

    const m2 = await Member.create({
      memberCode: 'IP-9002',
      name: 'Member Two',
      phone: '9800000002',
      email: 'm2@test.in',
      qrCodeToken: 'IPQR-TEST-2',
      planId,
      startDate: startOfDayIST(addDaysIST(new Date(), -40)),
      expiryDate: endOfDayIST(addDaysIST(new Date(), -10)),
      status: 'expired',
    });
    member2Id = m2._id;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('enforces role-based permissions on server endpoints', async () => {
    const memberAgent = await loginAs('m1@test.in', 'Pass@123');
    const trainerAgent = await loginAs('trainer@test.in', 'Pass@123');
    const receptionAgent = await loginAs('reception@test.in', 'Pass@123');

    // Member cannot access staff, all members, or reports
    expect((await memberAgent.get('/api/members')).status).toBe(403);
    expect((await memberAgent.get('/api/reports/revenue')).status).toBe(403);
    expect((await memberAgent.get(`/api/members/${member2Id}`)).status).toBe(403);
    expect((await memberAgent.get(`/api/members/${member1Id}`)).status).toBe(200);

    // Trainer sees only assigned member, cannot access billing or create plans
    const trainerMembers = await trainerAgent.get('/api/members');
    expect(trainerMembers.status).toBe(200);
    expect(trainerMembers.body.members).toHaveLength(1);
    expect(trainerMembers.body.members[0].memberCode).toBe('IP-9001');
    expect((await trainerAgent.get('/api/payments')).status).toBe(403);
    expect((await trainerAgent.post('/api/plans').send({ name: 'X', price: 100, durationDays: 10 })).status).toBe(403);

    // Receptionist cannot access reports or settings, CAN access members & payments
    expect((await receptionAgent.get('/api/reports/revenue')).status).toBe(403);
    expect((await receptionAgent.get('/api/members')).status).toBe(200);
  });

  it('creates partial payment, generates PDF receipt, cancels payment with reason & restores due', async () => {
    const receptionAgent = await loginAs('reception@test.in', 'Pass@123');

    // Create new member with partial payment (2500 total, 1000 paid -> 1500 due)
    const createRes = await receptionAgent.post('/api/members').send({
      name: 'Partial Pay Member',
      phone: '9800000099',
      planId: String(planId),
      includeJoiningFee: true,
      amountPaid: 1000,
      paymentMethod: 'upi',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.invoice.totalPayable).toBe(2500);
    expect(createRes.body.invoice.dueAmount).toBe(1500);
    expect(createRes.body.payment.receiptNumber).toMatch(/^RCP-\d{4}-\d{4}$/);

    const paymentId = createRes.body.payment._id;

    // Fetch PDF receipt
    const pdfRes = await receptionAgent.get(`/api/payments/${paymentId}/receipt`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Cancelling without reason fails
    const badCancel = await receptionAgent.post(`/api/payments/${paymentId}/cancel`).send({ reason: '' });
    expect(badCancel.status).toBe(400);

    // Cancelling with reason succeeds and restores full 2500 due
    const cancelRes = await receptionAgent
      .post(`/api/payments/${paymentId}/cancel`)
      .send({ reason: 'UPI transaction reversed' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.payment.status).toBe('cancelled');
    expect(cancelRes.body.payment.invoiceId.dueAmount).toBe(2500);
    expect(cancelRes.body.payment.invoiceId.status).toBe('unpaid');
  });

  it('renews active member from expiry date and expired member from today', async () => {
    const receptionAgent = await loginAs('reception@test.in', 'Pass@123');

    const beforeM1 = (await receptionAgent.get(`/api/members/${member1Id}`)).body.member;
    const expectedM1Expiry = getISTDateString(addDaysIST(beforeM1.expiryDate, 30));

    const renewM1 = await receptionAgent
      .post(`/api/members/${member1Id}/renew`)
      .send({ planId: String(planId), amountPaid: 2000, method: 'cash' });
    expect(renewM1.status).toBe(200);
    expect(renewM1.body.extendedFrom).toBe('expiry');
    expect(getISTDateString(renewM1.body.member.expiryDate)).toBe(expectedM1Expiry);

    const renewM2 = await receptionAgent
      .post(`/api/members/${member2Id}/renew`)
      .send({ planId: String(planId), amountPaid: 2000, method: 'cash' });
    expect(renewM2.status).toBe(200);
    expect(renewM2.body.extendedFrom).toBe('today');
    expect(getISTDateString(renewM2.body.member.startDate)).toBe(getISTDateString(new Date()));
  });

  it('handles class capacity, waiting list, and automatic waitlist promotion', async () => {
    const ownerAgent = await loginAs('owner@test.in', 'Pass@123');

    const clsRes = await ownerAgent.post('/api/classes').send({
      title: 'Small Group HIIT',
      category: 'HIIT',
      trainerId: String(trainerId),
      startTime: new Date(Date.now() + 86400000).toISOString(),
      capacity: 1,
    });
    expect(clsRes.status).toBe(201);
    const classId = clsRes.body.gymClass._id;

    const book1 = await ownerAgent.post(`/api/classes/${classId}/book`).send({ memberId: String(member1Id) });
    expect(book1.body.outcome).toBe('booked');

    const book2 = await ownerAgent.post(`/api/classes/${classId}/book`).send({ memberId: String(member2Id) });
    expect(book2.body.outcome).toBe('waitlisted');

    const cancel1 = await ownerAgent.post(`/api/classes/${classId}/cancel-booking`).send({ memberId: String(member1Id) });
    expect(String(cancel1.body.promotedMemberId)).toBe(String(member2Id));
  });
});
