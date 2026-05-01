const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema({
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    enum: ['vegetables', 'meat', 'dairy', 'beverages', 'spices', 'grains', 'other'],
    default: 'other'
  },
  unit: {
    type: String,
    required: true,
    enum: ['kg', 'liter', 'piece', 'pack', 'box', 'bottle'],
    default: 'piece'
  },
  quantity: {
    type: Number,
    required: true,
    min: 0
  },
  minQuantity: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  unitPrice: {
    type: Number,
    required: true,
    min: 0
  },
  supplier: {
    type: String,
    trim: true
  },
  expiryDate: {
    type: Date
  },
  location: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['in-stock', 'low-stock', 'out-of-stock', 'expired'],
    default: 'in-stock'
  },
  lastRestocked: {
    type: Date,
    default: Date.now
  },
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

inventorySchema.pre('save', function(next) {
  if (this.quantity <= 0) {
    this.status = 'out-of-stock';
  } else if (this.quantity <= this.minQuantity) {
    this.status = 'low-stock';
  } else {
    this.status = 'in-stock';
  }
  
  if (this.expiryDate && this.expiryDate < new Date()) {
    this.status = 'expired';
  }
  
  next();
});

inventorySchema.virtual('totalValue').get(function() {
  return this.quantity * this.unitPrice;
});

module.exports = mongoose.model('Inventory', inventorySchema);
