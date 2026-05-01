const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // Will be set when user account is created
  },
  employeeId: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    required: true,
    trim: true
  },
  address: {
    type: String,
    trim: true
  },
  position: {
    type: String,
    required: true,
    enum: ['chef', 'waiter', 'cashier', 'manager', 'delivery', 'other'],
    default: 'staff'
  },
  department: {
    type: String,
    trim: true
  },
  hireDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  salary: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'terminated'],
    default: 'active'
  },
  emergencyContact: {
    name: String,
    phone: String,
    relation: String
  },
  documents: [{
    type: String,
    name: String,
    uploadedAt: Date
  }],
  notes: {
    type: String,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

staffSchema.index({ organization: 1, employeeId: 1 }, { unique: true });

module.exports = mongoose.model('Staff', staffSchema);
