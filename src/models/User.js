const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  password_hash: {
    type: String,
    required: true
  },
  company_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: false
  },
  role: {
    type: String,
    enum: ['admin', 'manager', 'user'],
    default: 'user'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active'
  },
  groups: [{
    group_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group'
    },
    role: {
      type: String,
      enum: ['member', 'leader'],
      default: 'member'
    }
  }]
}, {
  timestamps: false
});

module.exports = mongoose.model('User', userSchema);
