const express = require('express');
const router = express.Router();
const { verifyToken, authorize } = require('../middleware/auth');
const notificationService = require('../services/notificationService');
const db = require('../config/database');

/**
 * Admin notification management routes
 */

// Send cycle start notifications
router.post('/cycle-start/:cycleId', 
  verifyToken, 
  authorize('admin', 'super_admin'), 
  async (req, res) => {
    try {
      const { cycleId } = req.params;
      
      // Verify cycle exists and user has permission
      const [cycles] = await db.execute(
        `SELECT fc.* FROM feedback_cycles fc
         WHERE fc.id = ? AND fc.institution_id = ?`,
        [cycleId, req.user.institution_id]
      );
      
      if (cycles.length === 0) {
        return res.status(404).json({ 
          success: false, 
          message: 'Cycle not found or no permission' 
        });
      }
      
      await notificationService.sendCycleStartNotifications(cycleId);
      
      res.json({ 
        success: true, 
        message: 'Cycle start notifications sent successfully' 
      });
    } catch (error) {
      console.error('Error sending cycle start notifications:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to send notifications' 
      });
    }
  }
);

// Send reminder notifications
router.post('/reminder/:cycleId', 
  verifyToken, 
  authorize('admin', 'super_admin'), 
  async (req, res) => {
    try {
      const { cycleId } = req.params;
      
      // Verify cycle exists and user has permission
      const [cycles] = await db.execute(
        `SELECT fc.* FROM feedback_cycles fc
         WHERE fc.id = ? AND fc.institution_id = ?`,
        [cycleId, req.user.institution_id]
      );
      
      if (cycles.length === 0) {
        return res.status(404).json({ 
          success: false, 
          message: 'Cycle not found or no permission' 
        });
      }
      
      await notificationService.sendReminderNotifications(cycleId);
      
      res.json({ 
        success: true, 
        message: 'Reminder notifications sent successfully' 
      });
    } catch (error) {
      console.error('Error sending reminder notifications:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to send notifications' 
      });
    }
  }
);

// Send cycle completion notifications
router.post('/cycle-end/:cycleId', 
  verifyToken, 
  authorize('admin', 'super_admin'), 
  async (req, res) => {
    try {
      const { cycleId } = req.params;
      
      // Verify cycle exists and user has permission
      const [cycles] = await db.execute(
        `SELECT fc.* FROM feedback_cycles fc
         WHERE fc.id = ? AND fc.institution_id = ?`,
        [cycleId, req.user.institution_id]
      );
      
      if (cycles.length === 0) {
        return res.status(404).json({ 
          success: false, 
          message: 'Cycle not found or no permission' 
        });
      }
      
      await notificationService.sendCycleCompletionNotifications(cycleId);
      
      res.json({ 
        success: true, 
        message: 'Cycle completion notifications sent successfully' 
      });
    } catch (error) {
      console.error('Error sending cycle completion notifications:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to send notifications' 
      });
    }
  }
);

// Get notification logs
router.get('/logs', 
  verifyToken, 
  authorize('admin', 'super_admin'), 
  async (req, res) => {
    try {
      const { page = 1, limit = 20, type, status } = req.query;
      const offset = (page - 1) * limit;
      
      let whereClause = '';
      let params = [];
      
      if (type) {
        whereClause += ' AND type = ?';
        params.push(type);
      }
      
      if (status) {
        whereClause += ' AND status = ?';
        params.push(status);
      }
      
      // Add pagination params
      params.push(parseInt(limit), offset);
      
      const [logs] = await db.execute(
        `SELECT * FROM notification_logs 
         WHERE 1=1 ${whereClause}
         ORDER BY created_at DESC 
         LIMIT ? OFFSET ?`,
        params
      );
      
      // Get total count
      const countParams = params.slice(0, -2); // Remove limit and offset
      const [countResult] = await db.execute(
        `SELECT COUNT(*) as total FROM notification_logs 
         WHERE 1=1 ${whereClause}`,
        countParams
      );
      
      res.json({
        success: true,
        logs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          totalPages: Math.ceil(countResult[0].total / limit)
        }
      });
    } catch (error) {
      console.error('Error fetching notification logs:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to fetch notification logs' 
      });
    }
  }
);

// Test email configuration
router.post('/test-email', 
  verifyToken, 
  authorize('admin', 'super_admin'), 
  async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email address is required' 
        });
      }
      
      const testVariables = {
        institutionName: 'Test Institution',
        cycleName: 'Test Cycle',
        userName: 'Test User',
        academicYear: '2024-25',
        semester: 'odd',
        startDate: new Date().toLocaleDateString(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString(),
        loginUrl: `${process.env.APP_URL || 'http://localhost:3000'}/student/feedback`
      };
      
      const result = await notificationService.sendEmail(email, 'cycleStart', testVariables);
      
      if (result.success) {
        res.json({ 
          success: true, 
          message: 'Test email sent successfully',
          messageId: result.messageId
        });
      } else {
        res.status(500).json({ 
          success: false, 
          message: 'Failed to send test email',
          error: result.error
        });
      }
    } catch (error) {
      console.error('Error sending test email:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to send test email' 
      });
    }
  }
);

// Get notification statistics
router.get('/stats', 
  verifyToken, 
  authorize('admin', 'super_admin'), 
  async (req, res) => {
    try {
      const [stats] = await db.execute(
        `SELECT 
           COUNT(*) as total_notifications,
           SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as successful_notifications,
           SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_notifications,
           SUM(CASE WHEN type = 'cycleStart' THEN 1 ELSE 0 END) as cycle_start_notifications,
           SUM(CASE WHEN type = 'reminderEmail' THEN 1 ELSE 0 END) as reminder_notifications,
           SUM(CASE WHEN type = 'cycleEnd' THEN 1 ELSE 0 END) as cycle_end_notifications,
           SUM(CASE WHEN type = 'lowParticipation' THEN 1 ELSE 0 END) as alert_notifications,
           SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 ELSE 0 END) as notifications_today,
           SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) as notifications_week
         FROM notification_logs`
      );
      
      const [recentActivity] = await db.execute(
        `SELECT 
           DATE(created_at) as date,
           COUNT(*) as count,
           SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as successful
         FROM notification_logs 
         WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
         GROUP BY DATE(created_at)
         ORDER BY date DESC
         LIMIT 30`
      );
      
      res.json({
        success: true,
        stats: stats[0],
        recentActivity
      });
    } catch (error) {
      console.error('Error fetching notification statistics:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to fetch notification statistics' 
      });
    }
  }
);

module.exports = router;