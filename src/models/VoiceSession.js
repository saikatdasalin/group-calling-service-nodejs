const mongoose = require('mongoose');

const voiceSessionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['group', 'private'],
    required: true
  },
  from_user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  to_user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  group_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: false
  },
  start_time: {
    type: Date,
    default: Date.now
  },
  end_time: {
    type: Date,
    required: false
  },
  status: {
    type: String,
    enum: ['active', 'ended', 'failed'],
    default: 'active'
  }
}, {
  timestamps: false
});

module.exports = mongoose.model('VoiceSession', voiceSessionSchema);
