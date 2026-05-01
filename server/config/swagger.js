const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Restaurant Management System API',
      version: '1.0.0',
      description: 'A comprehensive REST API for Restaurant Management System with MERN Stack',
      contact: {
        name: 'API Support',
        email: 'support@restaurant.com',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 5001}`,
        description: 'Development server',
      },
      {
        url: 'https://api.restaurant.com',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'User ID',
            },
            name: {
              type: 'string',
              description: 'User name',
            },
            email: {
              type: 'string',
              format: 'email',
              description: 'User email',
            },
            role: {
              type: 'string',
              enum: ['admin', 'manager', 'staff'],
              description: 'User role',
            },
            phone: {
              type: 'string',
              description: 'User phone number',
            },
          },
        },
        MenuItem: {
          type: 'object',
          properties: {
            _id: {
              type: 'string',
              description: 'Menu item ID',
            },
            name: {
              type: 'string',
              description: 'Item name',
            },
            description: {
              type: 'string',
              description: 'Item description',
            },
            category: {
              type: 'string',
              enum: ['appetizer', 'main-course', 'dessert', 'beverage', 'salad', 'soup', 'other'],
              description: 'Item category',
            },
            price: {
              type: 'number',
              description: 'Selling price',
            },
            cost: {
              type: 'number',
              description: 'Cost price',
            },
            image: {
              type: 'string',
              description: 'Image URL',
            },
            availability: {
              type: 'boolean',
              description: 'Availability status',
            },
          },
        },
        Order: {
          type: 'object',
          properties: {
            _id: {
              type: 'string',
              description: 'Order ID',
            },
            orderNumber: {
              type: 'string',
              description: 'Unique order number',
            },
            orderType: {
              type: 'string',
              enum: ['dining', 'takeaway', 'delivery'],
              description: 'Order type',
            },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  menuItem: {
                    type: 'string',
                    description: 'Menu item ID',
                  },
                  quantity: {
                    type: 'number',
                    description: 'Quantity',
                  },
                  price: {
                    type: 'number',
                    description: 'Item price',
                  },
                },
              },
            },
            total: {
              type: 'number',
              description: 'Total amount',
            },
            status: {
              type: 'string',
              enum: ['pending', 'preparing', 'ready', 'served', 'completed', 'cancelled'],
              description: 'Order status',
            },
            paymentStatus: {
              type: 'string',
              enum: ['pending', 'paid', 'refunded'],
              description: 'Payment status',
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'Error message',
            },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./routes/*.js'], // Path to the API routes
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
