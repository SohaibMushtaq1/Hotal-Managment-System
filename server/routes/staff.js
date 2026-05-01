const express = require('express');
const router = express.Router();
const Staff = require('../models/Staff');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { auth, checkPermission, adminAuth } = require('../middleware/auth');
const { emitToUser, emitToOrganization } = require('../socket');

// Get all staff
router.get('/', auth, checkPermission('staff', 'view'), async (req, res) => {
  try {
    const staff = await Staff.find({ organization: req.user.organization })
      .populate('user', 'email role status permissions')
      .sort({ createdAt: -1 });
    
    // If admin/owner, include password info
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin';
    const staffWithPasswords = await Promise.all(
      staff.map(async (member) => {
        const staffObj = member.toObject();
        if (isAdmin && member.user) {
          const user = await User.findById(member.user).select('password');
          if (user) {
            // For security, we'll show a masked password or indicate if password exists
            staffObj.hasPassword = !!user.password;
            // Only show actual password if explicitly requested (for admin viewing)
            staffObj.password = user.password ? '********' : null;
          }
        }
        return staffObj;
      })
    );
    
    res.json(staffWithPasswords);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single staff member
router.get('/:id', auth, checkPermission('staff', 'view'), async (req, res) => {
  try {
    const staff = await Staff.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create staff
router.post('/', auth, checkPermission('staff', 'edit'), async (req, res) => {
  try {
    const { password, ...staffData } = req.body;
    const employeeId = `EMP${Date.now()}`;
    
    // Get organization for serial number
    const organization = await Organization.findById(req.user.organization);
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }
    
    // Create user account if password is provided
    let userAccount = null;
    if (password && staffData.email) {
      // Check if user already exists
      const existingUser = await User.findOne({
        email: staffData.email,
        organization: req.user.organization
      });
      
      if (existingUser) {
        return res.status(400).json({ message: 'User with this email already exists' });
      }
      
      // Use provided permissions or default permissions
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
      
      const permissions = staffData.permissions || defaultPermissions;
      
      userAccount = new User({
        name: staffData.name,
        email: staffData.email,
        password: password,
        role: 'staff',
        organization: req.user.organization,
        organizationSerial: organization.serialNumber,
        permissions: permissions,
        phone: staffData.phone,
        createdBy: req.user.id
      });
      await userAccount.save();
    }
    
    // Create staff record
    const staff = new Staff({
      ...staffData,
      employeeId,
      organization: req.user.organization,
      user: userAccount ? userAccount._id : null
    });
    await staff.save();
    
    // Populate user in response
    const populatedStaff = await Staff.findById(staff._id)
      .populate('user', 'email role status permissions');
    
    // Emit socket event for new staff
    emitToOrganization(req.user.organization.toString(), 'staff_created', populatedStaff);
    
    res.status(201).json(populatedStaff);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update staff
router.put('/:id', auth, checkPermission('staff', 'edit'), async (req, res) => {
  try {
    const { permissions, ...staffData } = req.body;
    const staff = await Staff.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    
    // Update staff data
    Object.assign(staff, staffData);
    staff.updatedAt = Date.now();
    await staff.save();
    
    // Update user permissions if user account exists and permissions are provided
    if (staff.user && permissions) {
      const user = await User.findById(staff.user)
        .populate('organization');
      if (user) {
        user.permissions = permissions;
        await user.save();
        
        // Emit socket event to notify the user about permission update
        const userData = {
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
        };
        
        emitToUser(user._id.toString(), 'permissions_updated', userData);
        
        // Also notify organization admins
        emitToOrganization(req.user.organization.toString(), 'staff_permissions_updated', {
          staffId: staff._id,
          userId: user._id,
          permissions: permissions
        });
      }
    }
    
    // Populate user in response
    const populatedStaff = await Staff.findById(staff._id)
      .populate('user', 'email role status permissions');
    
    // Emit socket event for staff update
    emitToOrganization(req.user.organization.toString(), 'staff_updated', populatedStaff);
    
    res.json(populatedStaff);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get staff password info (admin only) - Note: passwords are hashed, so we can only show status
router.get('/:id/password', auth, adminAuth, async (req, res) => {
  try {
    const staff = await Staff.findOne({
      _id: req.params.id,
      organization: req.user.organization
    }).populate('user');
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    
    if (!staff.user) {
      return res.json({ 
        hasPassword: false,
        email: staff.email,
        message: 'No user account found for this staff member'
      });
    }
    
    const user = await User.findById(staff.user);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }
    
    res.json({ 
      email: user.email,
      hasPassword: !!user.password,
      // Note: We cannot show the actual password as it's hashed
      // Admin can reset it using the PUT endpoint
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Change staff password (admin only)
router.put('/:id/password', auth, adminAuth, async (req, res) => {
  try {
    const { newPassword } = req.body;
    
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    
    const staff = await Staff.findOne({
      _id: req.params.id,
      organization: req.user.organization
    }).populate('user');
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    
    if (!staff.user) {
      return res.status(404).json({ message: 'No user account found for this staff member' });
    }
    
    const user = await User.findById(staff.user);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }
    
    user.password = newPassword;
    await user.save();
    
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete staff
router.delete('/:id', auth, checkPermission('staff', 'edit'), async (req, res) => {
  try {
    const staff = await Staff.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    
    // Delete associated user account if exists
    if (staff.user) {
      await User.findByIdAndDelete(staff.user);
    }
    
    await Staff.findByIdAndDelete(req.params.id);
    
    // Emit socket event for staff deletion
    emitToOrganization(req.user.organization.toString(), 'staff_deleted', { id: staff._id });
    
    res.json({ message: 'Staff deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
