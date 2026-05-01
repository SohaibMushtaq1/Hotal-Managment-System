const express = require('express');
const router = express.Router();
const Organization = require('../models/Organization');
const User = require('../models/User');
const Staff = require('../models/Staff');
const { auth, ownerAuth } = require('../middleware/auth');

/**
 * @swagger
 * /api/organizations/next-serial:
 *   get:
 *     summary: Get next available organization serial number
 *     tags: [Organizations]
 *     security: []
 *     responses:
 *       200:
 *         description: Next available serial number
 */
router.get('/next-serial', async (req, res) => {
  try {
    const count = await Organization.countDocuments();
    let serialNumber = `ORG${String(count + 1).padStart(6, '0')}`;
    
    // Ensure uniqueness
    let exists = await Organization.findOne({ serialNumber });
    let counter = 1;
    while (exists) {
      serialNumber = `ORG${String(count + 1 + counter).padStart(6, '0')}`;
      exists = await Organization.findOne({ serialNumber });
      counter++;
    }
    
    res.json({ serialNumber });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/organizations:
 *   get:
 *     summary: Get all organizations for current user (owner can see all, others see their own)
 *     tags: [Organizations]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', auth, async (req, res) => {
  try {
    let organizations;
    if (req.user.role === 'owner') {
      // Owner can see all their organizations
      organizations = await Organization.find({ owner: req.user.id });
    } else {
      // Others see only their organization
      organizations = await Organization.find({ _id: req.user.organization });
    }
    res.json(organizations);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/organizations:
 *   post:
 *     summary: Create a new organization (owner only)
 *     tags: [Organizations]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', auth, ownerAuth, async (req, res) => {
  try {
    const { serialNumber, ...orgData } = req.body;
    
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
      
      // Ensure uniqueness
      let exists = await Organization.findOne({ serialNumber: finalSerialNumber });
      let counter = 1;
      while (exists) {
        finalSerialNumber = `ORG${String(count + 1 + counter).padStart(6, '0')}`;
        exists = await Organization.findOne({ serialNumber: finalSerialNumber });
        counter++;
      }
    }
    
    // Get owner user to set as owner
    const ownerUser = await User.findById(req.user.id);
    if (!ownerUser) {
      return res.status(404).json({ message: 'Owner user not found' });
    }
    
    const organization = new Organization({
      ...orgData,
      serialNumber: finalSerialNumber,
      owner: req.user.id
    });
    await organization.save();
    
    res.status(201).json(organization);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/organizations/{id}:
 *   get:
 *     summary: Get organization by ID
 *     tags: [Organizations]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', auth, async (req, res) => {
  try {
    const organization = await Organization.findById(req.params.id);
    
    // Check access
    if (req.user.role !== 'owner' && organization._id.toString() !== req.user.organization.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }
    res.json(organization);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/organizations/{id}:
 *   put:
 *     summary: Update organization (owner only)
 *     tags: [Organizations]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id', auth, ownerAuth, async (req, res) => {
  try {
    const organization = await Organization.findById(req.params.id);
    
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }
    
    if (organization.owner.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    Object.assign(organization, req.body);
    organization.updatedAt = Date.now();
    await organization.save();
    
    res.json(organization);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/organizations/switch:
 *   post:
 *     summary: Switch active organization context (owner only)
 *     tags: [Organizations]
 *     security:
 *       - bearerAuth: []
 */
router.post('/switch', auth, ownerAuth, async (req, res) => {
  try {
    const { organizationId } = req.body;
    
    const organization = await Organization.findOne({
      _id: organizationId,
      owner: req.user.id
    });
    
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found or access denied' });
    }
    
    // Update user's current organization
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    user.organization = organization._id;
    user.organizationSerial = organization.serialNumber;
    await user.save();
    
    // Return updated user data
    const updatedUser = await User.findById(user._id)
      .populate('organization')
      .select('-password');
    
    res.json({
      message: 'Organization switched successfully',
      user: {
        _id: updatedUser._id,
        id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        organization: {
          _id: organization._id,
          id: organization._id,
          name: organization.name,
          serialNumber: organization.serialNumber
        },
        organizationSerial: organization.serialNumber,
        permissions: updatedUser.permissions
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/organizations/{id}/staff:
 *   post:
 *     summary: Add staff to organization (owner only)
 *     tags: [Organizations]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/staff', auth, ownerAuth, async (req, res) => {
  try {
    const { organizationId, staffId, staffData, permissions } = req.body;
    const targetOrgId = req.params.id;
    
    // Verify organization ownership
    const organization = await Organization.findOne({
      _id: targetOrgId,
      owner: req.user.id
    });
    
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found or access denied' });
    }
    
    // If staffId is provided, copy existing staff to new organization
    if (staffId) {
      const existingStaff = await Staff.findById(staffId);
      if (!existingStaff) {
        return res.status(404).json({ message: 'Staff not found' });
      }
      
      // Check if staff already exists in target organization
      const existingInOrg = await Staff.findOne({
        email: existingStaff.email,
        organization: targetOrgId
      });
      
      if (existingInOrg) {
        return res.status(400).json({ message: 'Staff member already exists in this organization' });
      }
      
      // Create new staff record for this organization
      const employeeId = `EMP${Date.now()}`;
      const newStaff = new Staff({
        name: existingStaff.name,
        email: existingStaff.email,
        phone: existingStaff.phone,
        address: existingStaff.address,
        position: existingStaff.position,
        department: existingStaff.department,
        hireDate: new Date(),
        salary: existingStaff.salary,
        status: 'active',
        emergencyContact: existingStaff.emergencyContact,
        notes: existingStaff.notes,
        employeeId,
        organization: targetOrgId
      });
      await newStaff.save();
      
      // Create user account if password is provided
      if (staffData?.password) {
        const existingUser = await User.findOne({
          email: existingStaff.email,
          organization: targetOrgId
        });
        
        if (!existingUser) {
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
          
          const userAccount = new User({
            name: existingStaff.name,
            email: existingStaff.email,
            password: staffData.password,
            role: 'staff',
            organization: targetOrgId,
            organizationSerial: organization.serialNumber,
            permissions: permissions || defaultPermissions,
            phone: existingStaff.phone,
            createdBy: req.user.id
          });
          await userAccount.save();
          
          newStaff.user = userAccount._id;
          await newStaff.save();
        }
      }
      
      const populatedStaff = await Staff.findById(newStaff._id)
        .populate('user', 'email role status permissions');
      
      return res.status(201).json(populatedStaff);
    }
    
    // Otherwise, create new staff member
    if (!staffData) {
      return res.status(400).json({ message: 'Staff data is required' });
    }
    
    const { password, ...staffInfo } = staffData;
    const employeeId = `EMP${Date.now()}`;
    
    // Create user account if password is provided
    let userAccount = null;
    if (password && staffInfo.email) {
      const existingUser = await User.findOne({
        email: staffInfo.email,
        organization: targetOrgId
      });
      
      if (existingUser) {
        return res.status(400).json({ message: 'User with this email already exists in this organization' });
      }
      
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
      
      userAccount = new User({
        name: staffInfo.name,
        email: staffInfo.email,
        password: password,
        role: 'staff',
        organization: targetOrgId,
        organizationSerial: organization.serialNumber,
        permissions: permissions || defaultPermissions,
        phone: staffInfo.phone,
        createdBy: req.user.id
      });
      await userAccount.save();
    }
    
    // Create staff record
    const newStaff = new Staff({
      ...staffInfo,
      employeeId,
      organization: targetOrgId,
      user: userAccount ? userAccount._id : null
    });
    await newStaff.save();
    
    const populatedStaff = await Staff.findById(newStaff._id)
      .populate('user', 'email role status permissions');
    
    res.status(201).json(populatedStaff);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
