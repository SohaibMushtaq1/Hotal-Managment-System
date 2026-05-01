const mongoose = require('mongoose');
const User = require('../models/User');
const Organization = require('../models/Organization');
require('dotenv').config();

/**
 * Migration script to convert existing single-tenant data to multi-organization
 * Run this once to migrate existing data
 */
const migrate = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/restaurant_management');
    console.log('Connected to MongoDB');

    // Create default organization
    const defaultOrg = new Organization({
      name: 'Default Restaurant',
      serialNumber: 'ORG000001',
      email: 'admin@restaurant.com'
    });
    await defaultOrg.save();
    console.log('Created default organization:', defaultOrg.serialNumber);

    // Update all existing users to belong to default organization
    const users = await User.find({ organization: { $exists: false } });
    for (const user of users) {
      user.organization = defaultOrg._id;
      user.organizationSerial = defaultOrg.serialNumber;
      if (!user.permissions) {
        user.permissions = {
          menu: { view: true, edit: user.role === 'admin' },
          inventory: { view: true, edit: user.role === 'admin' },
          orders: { view: true, edit: true },
          staff: { view: true, edit: user.role === 'admin' },
          salary: { view: true, edit: user.role === 'admin' },
          sales: { view: true, edit: user.role === 'admin' },
          analytics: { view: true, edit: user.role === 'admin' },
          invoices: { view: true, edit: user.role === 'admin' }
        };
      }
      await user.save();
    }
    console.log(`Updated ${users.length} users`);

    // Update all other models to include organization
    const models = ['Menu', 'Inventory', 'Order', 'Staff', 'Salary', 'Sales'];
    for (const modelName of models) {
      const Model = mongoose.model(modelName);
      const items = await Model.find({ organization: { $exists: false } });
      for (const item of items) {
        item.organization = defaultOrg._id;
        await item.save();
      }
      console.log(`Updated ${items.length} ${modelName} records`);
    }

    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  }
};

migrate();
