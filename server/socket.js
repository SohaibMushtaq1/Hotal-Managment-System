const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('./models/User');

let io;

const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_super_secret_jwt_key');
      
      const user = await User.findById(decoded.id)
        .populate('organization')
        .select('-password');
      
      if (!user || user.status !== 'active') {
        return next(new Error('Authentication error: User not found or inactive'));
      }

      socket.userId = user._id.toString();
      socket.user = {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        organization: user.organization?._id?.toString(),
        organizationSerial: user.organizationSerial,
      };

      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.user.email} (${socket.userId})`);

    // Join user's organization room for organization-wide updates
    if (socket.user.organization) {
      socket.join(`org:${socket.user.organization}`);
    }

    // Join user's personal room for user-specific updates
    socket.join(`user:${socket.userId}`);

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.user.email} (${socket.userId})`);
    });
  });

  return io;
};

// Helper function to emit events to specific users or organizations
const emitToUser = (userId, event, data) => {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

const emitToOrganization = (organizationId, event, data) => {
  if (io) {
    io.to(`org:${organizationId}`).emit(event, data);
  }
};

const emitToAll = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

module.exports = {
  initializeSocket,
  getIO: () => io,
  emitToUser,
  emitToOrganization,
  emitToAll,
};
