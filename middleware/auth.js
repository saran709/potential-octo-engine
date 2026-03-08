const jwt = require('jsonwebtoken');
const { executeQuery } = require('../config/database');

// Verify JWT token
const verifyToken = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '') || req.session.token;
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user details from database
    const user = await executeQuery(
      `SELECT u.*, i.name as institution_name, d.name as department_name 
       FROM users u 
       LEFT JOIN institutions i ON u.institution_id = i.id 
       LEFT JOIN departments d ON u.department_id = d.id 
       WHERE u.id = ? AND u.status = 'active'`,
      [decoded.userId]
    );

    if (!user.length) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. User not found or inactive.'
      });
    }

    req.user = user[0];
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please login again.'
      });
    }
    
    return res.status(401).json({
      success: false,
      message: 'Invalid token.'
    });
  }
};

// Role-based authorization
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${roles.join(', ')}`
      });
    }

    next();
  };
};

// Institution-specific access control
const checkInstitutionAccess = (req, res, next) => {
  const institutionId = req.params.institutionId || req.body.institution_id || req.query.institution_id;
  
  if (!institutionId) {
    return res.status(400).json({
      success: false,
      message: 'Institution ID is required.'
    });
  }

  // Super admin can access all institutions
  if (req.user.role === 'super_admin') {
    return next();
  }

  // Other users can only access their own institution
  if (req.user.institution_id !== parseInt(institutionId)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only access your own institution.'
    });
  }

  next();
};

// Department-specific access control
const checkDepartmentAccess = (req, res, next) => {
  const departmentId = req.params.departmentId || req.body.department_id || req.query.department_id;
  
  if (!departmentId) {
    return res.status(400).json({
      success: false,
      message: 'Department ID is required.'
    });
  }

  // Super admin and institution admin can access all departments in their institution
  if (['super_admin', 'admin'].includes(req.user.role)) {
    return next();
  }

  // Faculty and students can only access their own department
  if (req.user.department_id !== parseInt(departmentId)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only access your own department.'
    });
  }

  next();
};

// Validate if user can access specific feedback cycle
const checkFeedbackCycleAccess = async (req, res, next) => {
  try {
    const cycleId = req.params.cycleId || req.body.cycle_id || req.query.cycle_id;
    
    if (!cycleId) {
      return res.status(400).json({
        success: false,
        message: 'Feedback cycle ID is required.'
      });
    }

    const cycle = await executeQuery(
      'SELECT * FROM feedback_cycles WHERE id = ?',
      [cycleId]
    );

    if (!cycle.length) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found.'
      });
    }

    const cycleData = cycle[0];

    // Super admin can access all cycles
    if (req.user.role === 'super_admin') {
      req.cycle = cycleData;
      return next();
    }

    // Institution admin can access cycles in their institution
    if (req.user.role === 'admin' && req.user.institution_id === cycleData.institution_id) {
      req.cycle = cycleData;
      return next();
    }

    // Faculty and students must belong to the same institution
    if (req.user.institution_id !== cycleData.institution_id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only access feedback cycles from your institution.'
      });
    }

    // Additional checks for students - they can only access if they have courses in the cycle
    if (req.user.role === 'student') {
      const studentCourses = await executeQuery(
        `SELECT DISTINCT fc.course_id 
         FROM faculty_courses fc 
         JOIN student_enrollments se ON fc.course_id = se.course_id 
         WHERE se.student_id = ? AND fc.academic_year = ? AND fc.semester = ?`,
        [req.user.id, cycleData.academic_year, cycleData.semester]
      );

      if (!studentCourses.length) {
        return res.status(403).json({
          success: false,
          message: 'You are not enrolled in any courses for this feedback cycle.'
        });
      }
    }

    req.cycle = cycleData;
    next();
  } catch (error) {
    console.error('Error checking feedback cycle access:', error);
    return res.status(500).json({
      success: false,
      message: 'Error validating feedback cycle access.'
    });
  }
};

// Check if feedback cycle is active and within submission period
const checkFeedbackCycleStatus = (req, res, next) => {
  if (!req.cycle) {
    return res.status(400).json({
      success: false,
      message: 'Feedback cycle data not available.'
    });
  }

  const now = new Date();
  const startDate = new Date(req.cycle.start_date);
  const endDate = new Date(req.cycle.end_date);

  if (req.cycle.status !== 'active') {
    return res.status(400).json({
      success: false,
      message: 'Feedback cycle is not active.',
      cycle_status: req.cycle.status
    });
  }

  if (now < startDate) {
    return res.status(400).json({
      success: false,
      message: 'Feedback cycle has not started yet.',
      start_date: req.cycle.start_date
    });
  }

  if (now > endDate) {
    return res.status(400).json({
      success: false,
      message: 'Feedback cycle has ended.',
      end_date: req.cycle.end_date
    });
  }

  next();
};

// Log user activity for audit
const logActivity = (action) => {
  return async (req, res, next) => {
    try {
      const logData = {
        user_id: req.user?.id || null,
        action: action,
        ip_address: req.ip || req.connection.remoteAddress,
        user_agent: req.get('User-Agent'),
        table_name: req.params.table || null,
        record_id: req.params.id || null
      };

      // Store in audit log
      await executeQuery(
        'INSERT INTO audit_logs (user_id, action, table_name, record_id, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?)',
        [logData.user_id, logData.action, logData.table_name, logData.record_id, logData.ip_address, logData.user_agent]
      );

      next();
    } catch (error) {
      console.error('Error logging activity:', error);
      next(); // Continue even if logging fails
    }
  };
};

module.exports = {
  verifyToken,
  authorize,
  checkInstitutionAccess,
  checkDepartmentAccess,
  checkFeedbackCycleAccess,
  checkFeedbackCycleStatus,
  logActivity
};