import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import WifiIcon from '@mui/icons-material/Wifi';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  useGetDashboardDataQuery,
} from '../store/api/analyticsApi';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../context/SocketContext';
import { toast } from 'react-toastify';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

export default function Dashboard() {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const [socketState, setSocketState] = useState({
    isConnected: false,
    lastUpdate: null,
    reconnectAttempts: 0,
  });
  const [permissionsUpdated, setPermissionsUpdated] = useState(false);

  // Permission checks
  const isOwner = user?.role === 'owner';
  const isAdmin = user?.role === 'admin';
  const hasFullAccess = isOwner || isAdmin;
  
  const permissions = user?.permissions || {};
  const canViewOrders = hasFullAccess || permissions.orders?.view === true;
  const canViewSales = hasFullAccess || permissions.sales?.view === true || permissions.analytics?.view === true;
  const canViewAnalytics = hasFullAccess || permissions.analytics?.view === true;
  const canViewMenu = hasFullAccess || permissions.menu?.view === true || permissions.analytics?.view === true;

  // Only fetch dashboard data if user has analytics permission
  // The API requires analytics.view permission, so skip if user doesn't have it
  const { data: dashboardData, isLoading, error, refetch: refetchDashboard } = useGetDashboardDataQuery(undefined, {
    skip: !canViewAnalytics,
  });

  // Update socket state
  useEffect(() => {
    setSocketState(prev => ({
      ...prev,
      isConnected: isConnected,
      lastUpdate: isConnected ? new Date() : prev.lastUpdate,
    }));
  }, [isConnected]);

  // Listen to socket events for permission updates and data refresh
  useEffect(() => {
    if (!socket || !user) return;

    const handlePermissionsUpdated = (updatedUserData) => {
      // Only process if this is the current user
      if (updatedUserData._id === user._id || updatedUserData.id === user._id) {
        setPermissionsUpdated(true);
        setSocketState(prev => ({
          ...prev,
          lastUpdate: new Date(),
        }));
        
        // If user gained analytics permission, refetch dashboard data
        const newCanViewAnalytics = 
          updatedUserData.role === 'owner' || 
          updatedUserData.role === 'admin' || 
          updatedUserData.permissions?.analytics?.view === true;
        
        if (newCanViewAnalytics && !canViewAnalytics) {
          // User just gained analytics permission, refetch data
          setTimeout(() => {
            refetchDashboard();
            toast.success('Analytics access granted! Refreshing dashboard...');
          }, 500);
        } else if (canViewAnalytics) {
          // User already has access, just refresh data
          refetchDashboard();
          toast.info('Dashboard data refreshed');
        }
      }
    };

    const handleConnect = () => {
      setSocketState(prev => ({
        ...prev,
        isConnected: true,
        lastUpdate: new Date(),
        reconnectAttempts: 0,
      }));
      toast.success('Real-time connection established');
    };

    const handleDisconnect = () => {
      setSocketState(prev => ({
        ...prev,
        isConnected: false,
        reconnectAttempts: prev.reconnectAttempts + 1,
      }));
      toast.warning('Real-time connection lost. Reconnecting...');
    };

    const handleReconnect = () => {
      setSocketState(prev => ({
        ...prev,
        isConnected: true,
        lastUpdate: new Date(),
      }));
      toast.success('Real-time connection restored');
      // Refetch data on reconnect
      if (canViewAnalytics) {
        refetchDashboard();
      }
    };

    // Register event listeners
    socket.on('permissions_updated', handlePermissionsUpdated);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('reconnect', handleReconnect);

    // Cleanup
    return () => {
      socket.off('permissions_updated', handlePermissionsUpdated);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('reconnect', handleReconnect);
    };
  }, [socket, user, canViewAnalytics, refetchDashboard]);

  // Reset permissions updated flag after a delay
  useEffect(() => {
    if (permissionsUpdated) {
      const timer = setTimeout(() => {
        setPermissionsUpdated(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [permissionsUpdated]);

  // Default data structure - used when API call is skipped or data is not available
  const defaultData = {
    today: { orders: 0, revenue: 0 },
    thisMonth: { orders: 0, revenue: 0 },
    orderTypes: { dining: 0, takeaway: 0, delivery: 0 },
    orderStatus: { pending: 0, preparing: 0, ready: 0, completed: 0 },
    revenueByType: { dining: 0, takeaway: 0, delivery: 0 },
    dailyRevenue: [],
    topItems: [],
  };

  // Use dashboard data if available, otherwise use default empty data
  const data = dashboardData || defaultData;

  // Show loading only if we're actually fetching data
  if (isLoading && canViewAnalytics) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>
          Dashboard
        </Typography>
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <CircularProgress />
        </Box>
      </Box>
    );
  }

  // Show error only if we tried to fetch and got an error
  if (error && canViewAnalytics) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>
          Dashboard
        </Typography>
        <Paper sx={{ p: 3, mt: 2 }}>
          <Typography color="error">Error loading dashboard data</Typography>
        </Paper>
      </Box>
    );
  }

  const orderTypeData = [
    { name: 'Dining', value: data.orderTypes.dining },
    { name: 'Takeaway', value: data.orderTypes.takeaway },
    { name: 'Delivery', value: data.orderTypes.delivery },
  ];

  const handleManualRefresh = () => {
    if (canViewAnalytics) {
      refetchDashboard();
      toast.info('Refreshing dashboard data...');
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4">
          Dashboard
        </Typography>
        <Box display="flex" alignItems="center" gap={1}>
          {/* Socket Connection Status */}
          <Tooltip 
            title={
              socketState.isConnected 
                ? `Connected - Last update: ${socketState.lastUpdate ? new Date(socketState.lastUpdate).toLocaleTimeString() : 'N/A'}`
                : `Disconnected${socketState.reconnectAttempts > 0 ? ` - Reconnect attempts: ${socketState.reconnectAttempts}` : ''}`
            }
          >
            <Chip
              icon={socketState.isConnected ? <WifiIcon /> : <WifiOffIcon />}
              label={socketState.isConnected ? 'Live' : 'Offline'}
              color={socketState.isConnected ? 'success' : 'default'}
              size="small"
              variant={socketState.isConnected ? 'filled' : 'outlined'}
            />
          </Tooltip>
          
          {/* Manual Refresh Button */}
          {canViewAnalytics && (
            <Tooltip title="Refresh dashboard data">
              <IconButton 
                onClick={handleManualRefresh} 
                disabled={isLoading}
                size="small"
                color="primary"
              >
                <RefreshIcon />
              </IconButton>
            </Tooltip>
          )}
          
          {/* Permissions Updated Indicator */}
          {permissionsUpdated && (
            <Chip
              label="Permissions Updated"
              color="info"
              size="small"
              sx={{ animation: 'pulse 2s infinite' }}
            />
          )}
        </Box>
      </Box>

      <Grid container spacing={3} sx={{ mt: 1 }}>
        {/* Today's Stats */}
        {canViewOrders && (
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Today's Orders
                </Typography>
                {canViewAnalytics ? (
                  <Typography variant="h4">
                    {data.today.orders}
                  </Typography>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    Analytics permission required
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}
        {canViewSales && (
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Today's Revenue
                </Typography>
                {canViewAnalytics ? (
                  <Typography variant="h4">
                    ${data.today.revenue.toFixed(2)}
                  </Typography>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    Analytics permission required
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}
        {canViewOrders && (
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  This Month Orders
                </Typography>
                {canViewAnalytics ? (
                  <Typography variant="h4">
                    {data.thisMonth.orders}
                  </Typography>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    Analytics permission required
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}
        {canViewSales && (
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  This Month Revenue
                </Typography>
                {canViewAnalytics ? (
                  <Typography variant="h4">
                    ${data.thisMonth.revenue.toFixed(2)}
                  </Typography>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    Analytics permission required
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Revenue Chart */}
        {canViewSales && (
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Daily Revenue (Last 7 Days)
              </Typography>
              {canViewAnalytics && data.dailyRevenue.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={data.dailyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <RechartsTooltip />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" stroke="#8884d8" name="Revenue ($)" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography color="textSecondary">
                    {!canViewAnalytics 
                      ? 'Analytics permission required to view revenue data'
                      : 'No revenue data available'}
                  </Typography>
                </Box>
              )}
            </Paper>
          </Grid>
        )}

        {/* Order Type Distribution */}
        {canViewOrders && (
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Order Type Distribution
              </Typography>
              {canViewAnalytics && orderTypeData.some(item => item.value > 0) ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={orderTypeData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {orderTypeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography color="textSecondary">
                    {!canViewAnalytics 
                      ? 'Analytics permission required to view order distribution'
                      : 'No order data available'}
                  </Typography>
                </Box>
              )}
            </Paper>
          </Grid>
        )}

        {/* Top Selling Items */}
        {canViewMenu && (
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Top Selling Items
              </Typography>
              {canViewAnalytics && data.topItems.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={data.topItems.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                    <YAxis />
                    <RechartsTooltip />
                    <Bar dataKey="quantity" fill="#8884d8" name="Quantity Sold" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography color="textSecondary">
                    {!canViewAnalytics 
                      ? 'Analytics permission required to view top selling items'
                      : 'No menu sales data available'}
                  </Typography>
                </Box>
              )}
            </Paper>
          </Grid>
        )}

        {/* Order Status */}
        {canViewOrders && (
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Order Status
              </Typography>
              {canViewAnalytics ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={[
                    { name: 'Pending', value: data.orderStatus.pending },
                    { name: 'Preparing', value: data.orderStatus.preparing },
                    { name: 'Ready', value: data.orderStatus.ready },
                    { name: 'Completed', value: data.orderStatus.completed },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <RechartsTooltip />
                    <Bar dataKey="value" fill="#82ca9d" name="Count" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography color="textSecondary">
                    Analytics permission required to view order status data
                  </Typography>
                </Box>
              )}
            </Paper>
          </Grid>
        )}

        {/* Show message if user has no permissions to view any dashboard data */}
        {!canViewOrders && !canViewSales && !canViewMenu && !canViewAnalytics && (
          <Grid item xs={12}>
            <Paper sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="h6" color="textSecondary">
                No Dashboard Data Available
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                You don't have permission to view any dashboard statistics. Please contact your administrator.
              </Typography>
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
