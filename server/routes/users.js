const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Organization = require('../models/Organization');
const { auth, ownerAuth, adminAuth } = require('../middleware/auth');

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Get all users in organization (owner/admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', auth, adminAuth, async (req, res) => {
  try {
    const users = await User.find({ organization: req.user.organization })
      .populate('organization', 'name serialNumber')
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Create a new user (owner/admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', auth, adminAuth, async (req, res) => {
  try {
    const { name, email, password, role, permissions, phone } = req.body;

    // Check if user exists in this organization
    const existingUser = await User.findOne({ 
      email, 
      organization: req.user.organization 
    });
    
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists in this organization' });
    }

    // Get organization
    const organization = await Organization.findById(req.user.organization);
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    // Set default permissions if not provided
    const defaultPermissions = {
      menu: { view: false, edit: false },
      inventory: { view: false, edit: false },
      orders: { view: false, edit: false },
      staff: { view: false, edit: false },
      salary: { view: false, edit: false },
      sales: { view: false, edit: false },
      analytics: { view: false, edit: false },
      invoices: { view: false, edit: false }
    };

    const user = new User({
      name,
      email,
      password,
      role: role || 'staff',
      organization: req.user.organization,
      organizationSerial: organization.serialNumber,
      permissions: permissions || defaultPermissions,
      phone,
      createdBy: req.user.id
    });

    await user.save();

    const userResponse = await User.findById(user._id)
      .populate('organization', 'name serialNumber')
      .select('-password');

    res.status(201).json(userResponse);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get user by ID
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', auth, adminAuth, async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      organization: req.user.organization
    })
      .populate('organization', 'name serialNumber')
      .select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/users/{id}:
 *   put:
 *     summary: Update user (owner/admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id', auth, adminAuth, async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent changing owner role
    if (user.role === 'owner' && req.body.role && req.body.role !== 'owner') {
      return res.status(403).json({ message: 'Cannot change owner role' });
    }

    // Update fields
    if (req.body.name) user.name = req.body.name;
    if (req.body.email) user.email = req.body.email;
    if (req.body.password) user.password = req.body.password;
    if (req.body.role && req.user.role === 'owner') user.role = req.body.role;
    if (req.body.permissions) user.permissions = req.body.permissions;
    if (req.body.phone) user.phone = req.body.phone;
    if (req.body.status) user.status = req.body.status;

    await user.save();

    const updatedUser = await User.findById(user._id)
      .populate('organization', 'name serialNumber')
      .select('-password');

    res.json(updatedUser);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/users/{id}:
 *   delete:
 *     summary: Delete user (owner only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', auth, ownerAuth, async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'owner') {
      return res.status(403).json({ message: 'Cannot delete owner' });
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
