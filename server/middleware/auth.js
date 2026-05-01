const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_super_secret_jwt_key');
    
    // Fetch full user with organization and permissions
    const user = await User.findById(decoded.id)
      .populate('organization')
      .select('-password');
    
    if (!user || user.status !== 'active') {
      return res.status(401).json({ message: 'User not found or inactive' });
    }
    
    req.user = {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      organization: user.organization,
      organizationSerial: user.organizationSerial,
      permissions: user.permissions
    };
    
    next();
  } catch (error) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

const ownerAuth = (req, res, next) => {
  if (req.user && req.user.role === 'owner') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Owner only.' });
  }
};

const adminAuth = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.user.role === 'owner')) {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Admin or Owner only.' });
  }
};

// Permission middleware factory
const checkPermission = (resource, action = 'view') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    // Owner and admin have full access
    if (req.user.role === 'owner' || req.user.role === 'admin') {
      return next();
    }

    // Check specific permission
    const permission = req.user.permissions?.[resource]?.[action];
    if (permission) {
      return next();
    }

    res.status(403).json({ 
      message: `Access denied. ${action} permission required for ${resource}.` 
    });
  };
};

module.exports = { auth, ownerAuth, adminAuth, checkPermission };
