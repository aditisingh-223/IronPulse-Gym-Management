import mongoose from 'mongoose';

const communicationLogSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['reminder', 'announcement'], default: 'reminder' },
    channel: { type: String, enum: ['whatsapp', 'sms', 'email'], required: true },
    recipientMemberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    recipientName: { type: String, default: '' },
    recipientContact: { type: String, default: '' },
    subject: { type: String, default: '' },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ['sent', 'test_sent', 'skipped_opt_out', 'failed'],
      default: 'test_sent',
    },
    isTestMode: { type: Boolean, default: true },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const CommunicationLog = mongoose.model('CommunicationLog', communicationLogSchema);
