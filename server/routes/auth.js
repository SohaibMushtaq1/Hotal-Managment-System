const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { auth } = require('../middleware/auth');

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new organization owner (creates organization)
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *               - organizationName
 *             properties:
 *               name:
 *                 type: string
 *                 example: John Doe
 *               email:
 *                 type: string
 *                 format: email
 *                 example: owner@restaurant.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: password123
 *               organizationName:
 *                 type: string
 *                 example: My Restaurant
 *               phone:
 *                 type: string
 *                 example: +1234567890
 *     responses:
 *       201:
 *         description: Organization and owner created successfully
 *       400:
 *         description: User already exists or validation error
 */
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, organizationName, phone, serialNumber } = req.body;

    if (!organizationName) {
      return res.status(400).json({ message: 'Organization name is required' });
    }

    // Check if email exists in any organization
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Handle serial number - check uniqueness if provided
    let finalSerialNumber = serialNumber?.trim().toUpperCase();
    
    if (finalSerialNumber) {
      // Check if serial number already exists
      const existingOrg = await Organization.findOne({ serialNumber: finalSerialNumber });
      if (existingOrg) {
        return res.status(400).json({ message: 'Organization serial number already exists. Please choose a different one.' });
      }
    } else {
      // Auto-generate serial number
      const count = await Organization.countDocuments();
      finalSerialNumber = `ORG${String(count + 1).padStart(6, '0')}`;
      
      // Ensure uniqueness (in case of race condition)
      let exists = await Organization.findOne({ serialNumber: finalSerialNumber });
      let counter = 1;
      while (exists) {
        finalSerialNumber = `ORG${String(count + 1 + counter).padStart(6, '0')}`;
        exists = await Organization.findOne({ serialNumber: finalSerialNumber });
        counter++;
      }
    }

    // Create a temporary user document to get the ID for owner reference
    // We'll create the actual user after organization is created
    const tempUser = new User({
      name,
      email,
      password,
      role: 'owner',
      permissions: {
        menu: { view: true, edit: true },
        inventory: { view: true, edit: true },
        orders: { view: true, edit: true },
        staff: { view: true, edit: true },
        salary: { view: true, edit: true },
        sales: { view: true, edit: true },
        analytics: { view: true, edit: true },
        invoices: { view: true, edit: true }
      },
      phone
    });
    await tempUser.save();

    // Create organization with owner and serial number
    const organization = new Organization({
      name: organizationName,
      email: email,
      phone: phone,
      serialNumber: finalSerialNumber,
      owner: tempUser._id
    });
    await organization.save();

    // Update user with organization reference
    tempUser.organization = organization._id;
    tempUser.organizationSerial = finalSerialNumber;
    await tempUser.save();

    const token = jwt.sign(
      { id: tempUser._id, role: tempUser.role, organization: organization._id },
      process.env.JWT_SECRET || 'your_super_secret_jwt_key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        _id: tempUser._id,
        id: tempUser._id,
        name: tempUser.name,
        email: tempUser.email,
        role: tempUser.role,
        organizationRole: tempUser.organizationRole,
        organizationSerial: tempUser.organizationSerial,
        permissions: tempUser.permissions,
        organization: {
          _id: organization._id,
          id: organization._id,
          name: organization.name,
          serialNumber: organization.serialNumber
        }
      }
    });
  } catch (error) {
    // Handle validation errors specifically
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors || {}).map(e => e.message);
      return res.status(400).json({ message: messages.join(', ') || error.message });
    }
    // Handle duplicate key errors (e.g., email already exists)
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email or organization serial number already exists' });
    }
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - organizationSerial
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *               organizationSerial:
 *                 type: string
 *                 example: ORG000001
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Invalid credentials
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password, organizationSerial } = req.body;

    if (!organizationSerial) {
      return res.status(400).json({ message: 'Organization serial number is required' });
    }

    const user = await User.findOne({ email, organizationSerial })
      .populate('organization');
    
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    if (user.status !== 'active') {
      return res.status(400).json({ message: 'Account is inactive' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role, organization: user.organization._id },
      process.env.JWT_SECRET || 'your_super_secret_jwt_key',
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationRole: user.organizationRole,
        organizationSerial: user.organizationSerial,
        permissions: user.permissions,
        organization: {
          _id: user.organization._id,
          id: user.organization._id,
          name: user.organization.name,
          serialNumber: user.organization.serialNumber || user.organizationSerial
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get current authenticated user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user information
 *       401:
 *         description: Unauthorized
 */
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('organization')
      .select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationRole: user.organizationRole,
      organizationSerial: user.organizationSerial,
      permissions: user.permissions,
      status: user.status,
      organization: user.organization ? {
        _id: user.organization._id,
        id: user.organization._id,
        name: user.organization.name,
        serialNumber: user.organization.serialNumber
      } : null
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Reset password for a user by email (forgot password)
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - organizationSerial
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@restaurant.com
 *               organizationSerial:
 *                 type: string
 *                 example: ORG000001
 *     responses:
 *       200:
 *         description: Password reset successfully. Returns temporary password.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Password reset successfully
 *                 temporaryPassword:
 *                   type: string
 *                   example: TempPass123!
 *                   description: Temporary password (in production, this should be sent via email)
 *       400:
 *         description: User not found or invalid request
 *       404:
 *         description: User not found with the provided email and organization
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const { email, organizationSerial } = req.body;

    if (!email || !organizationSerial) {
      return res.status(400).json({ message: 'Email and organization serial number are required' });
    }

    const user = await User.findOne({ 
      email: email.toLowerCase().trim(), 
      organizationSerial: organizationSerial.trim().toUpperCase() 
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found with the provided email and organization' });
    }

    if (user.status !== 'active') {
      return res.status(400).json({ message: 'Account is inactive. Please contact administrator.' });
    }

    // Generate a temporary random password
    const generateTempPassword = () => {
      const length = 12;
      const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
      let password = '';
      // Ensure at least one uppercase, one lowercase, one number, and one special character
      password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)];
      password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
      password += '0123456789'[Math.floor(Math.random() * 10)];
      password += '!@#$%^&*'[Math.floor(Math.random() * 8)];
      
      for (let i = password.length; i < length; i++) {
        password += charset[Math.floor(Math.random() * charset.length)];
      }
      
      // Shuffle the password
      return password.split('').sort(() => Math.random() - 0.5).join('');
    };

    const temporaryPassword = generateTempPassword();

    // Update user password
    user.password = temporaryPassword;
    await user.save();

    // In production, send the password via email instead of returning it
    // For now, we return it in the response
    res.json({
      message: 'Password reset successfully. Please use the temporary password to login and change it immediately.',
      temporaryPassword: temporaryPassword
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/auth/change-password:
 *   put:
 *     summary: Change user's own password (requires authentication)
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 format: password
 *                 example: oldPassword123
 *                 description: Current password
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 example: newPassword123
 *                 description: New password (minimum 6 characters)
 *     responses:
 *       200:
 *         description: Password changed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Password changed successfully
 *       400:
 *         description: Invalid current password or validation error
 *       401:
 *         description: Unauthorized - Authentication required
 *       404:
 *         description: User not found
 */
router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
