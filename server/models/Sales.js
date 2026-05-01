const mongoose = require('mongoose');

const salesSchema = new mongoose.Schema({
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  orders: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  }],
  totalRevenue: {
    type: Number,
    required: true,
    default: 0
  },
  totalCost: {
    type: Number,
    required: true,
    default: 0
  },
  totalProfit: {
    type: Number,
    required: true,
    default: 0
  },
  orderCount: {
    type: Number,
    default: 0
  },
  diningRevenue: {
    type: Number,
    default: 0
  },
  takeawayRevenue: {
    type: Number,
    default: 0
  },
  deliveryRevenue: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    trim: true
  }
});

salesSchema.index({ date: 1 });

module.exports = mongoose.model('Sales', salesSchema);
