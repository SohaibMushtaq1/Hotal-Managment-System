const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['owner', 'admin', 'manager', 'staff'],
    default: 'staff'
  },
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    // Not required for initial owner creation, will be set after organization is created
    required: false
  },
  organizationSerial: {
    type: String,
    // Not required for initial owner creation, will be set after organization is created
    required: false,
    index: true
  },
  permissions: {
    menu: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    inventory: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    orders: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    staff: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    salary: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    sales: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    analytics: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    },
    invoices: {
      view: { type: Boolean, default: false },
      edit: { type: Boolean, default: false }
    }
  },
  phone: {
    type: String,
    trim: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index for email and organization (unique email per organization)
// Only create index if organization exists (sparse index)
userSchema.index({ email: 1, organization: 1 }, { unique: true, sparse: true });

userSchema.pre('save', async function(next) {
  // Hash password if modified
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Validate that users have organization and organizationSerial (except during initial owner creation)
userSchema.pre('save', async function(next) {
  // Allow owners to be created without organization initially (during registration)
  // This happens when creating the first user for a new organization
  if (this.role === 'owner' && !this.organization && !this.organizationSerial && this.isNew) {
    return next(); // This is the initial owner creation during registration
  }
  
  // For all other cases (including owners after initial creation), both fields are required
  if (!this.organization || !this.organizationSerial) {
    const error = new Error('Organization and organizationSerial are required');
    error.name = 'ValidationError';
    return next(error);
  }
  next();
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
