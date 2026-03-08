const express = require('express');
const router = express.Router();
const path = require('path');

// Middleware to check authentication
const requireAuth = (req, res, next) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
};

// Middleware to check admin role
const requireAdmin = (req, res, next) => {
  if (!req.session.user || !['admin', 'super_admin'].includes(req.session.user.role)) {
    return res.status(403).render('error', {
      title: '403 - Access Denied',
      message: 'You do not have permission to access this page.',
      error: { status: 403 }
    });
  }
  next();
};

// @route   GET /
// @desc    Home page
// @access  Public
router.get('/', (req, res) => {
  res.render('index', {
    title: 'Paavai Feedback System',
    user: req.session.user || null
  });
});

// @route   GET /login
// @desc    Login page
// @access  Public
router.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect('/dashboard');
  }
  
  res.render('auth/login', {
    title: 'Login - Paavai Feedback System',
    error: null
  });
});

// @route   GET /dashboard
// @desc    User dashboard
// @access  Private
router.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard/index', {
    title: 'Dashboard - Paavai Feedback System',
    user: req.session.user
  });
});

// Admin Routes

// @route   GET /admin/dashboard
// @desc    Admin dashboard
// @access  Private (Admin only)
router.get('/admin/dashboard', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/dashboard', {
    title: 'Admin Dashboard - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/cycles
// @desc    Feedback cycles management
// @access  Private (Admin only)
router.get('/admin/cycles', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/cycles', {
    title: 'Feedback Cycles - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/questions
// @desc    Question bank management
// @access  Private (Admin only)
router.get('/admin/questions', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/questions', {
    title: 'Question Bank - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/users
// @desc    User management
// @access  Private (Admin only)
router.get('/admin/users', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/users', {
    title: 'User Management - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/reports
// @desc    Reports and analytics
// @access  Private (Admin only)
router.get('/admin/reports', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/reports', {
    title: 'Reports & Analytics - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/departments
// @desc    Department management
// @access  Private (Admin only)
router.get('/admin/departments', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/departments', {
    title: 'Department Management - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/courses
// @desc    Course management
// @access  Private (Admin only)
router.get('/admin/courses', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/courses', {
    title: 'Course Management - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /admin/settings
// @desc    System settings
// @access  Private (Admin only)
router.get('/admin/settings', requireAuth, requireAdmin, (req, res) => {
  res.render('admin/settings', {
    title: 'System Settings - Paavai Feedback System',
    user: req.session.user
  });
});

// Faculty Routes

// @route   GET /faculty/dashboard
// @desc    Faculty dashboard
// @access  Private (Faculty only)
router.get('/faculty/dashboard', requireAuth, (req, res) => {
  if (req.session.user.role !== 'faculty') {
    return res.redirect('/dashboard');
  }
  
  res.render('faculty/dashboard', {
    title: 'Faculty Dashboard - Paavai Feedback System',
    user: req.session.user
  });
});

// Student Routes

// @route   GET /student/feedback
// @desc    Student feedback submission
// @access  Private (Student only)
router.get('/student/feedback', requireAuth, (req, res) => {
  if (req.session.user.role !== 'student') {
    return res.redirect('/dashboard');
  }
  
  res.render('student/feedback', {
    title: 'Submit Feedback - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /student/status
// @desc    Student feedback status
// @access  Private (Student only)
router.get('/student/status', requireAuth, (req, res) => {
  if (req.session.user.role !== 'student') {
    return res.redirect('/dashboard');
  }
  
  res.render('student/status', {
    title: 'Feedback Status - Paavai Feedback System',
    user: req.session.user
  });
});

// General Routes

// @route   GET /profile
// @desc    User profile
// @access  Private
router.get('/profile', requireAuth, (req, res) => {
  res.render('profile/index', {
    title: 'Profile - Paavai Feedback System',
    user: req.session.user
  });
});

// @route   GET /help
// @desc    Help and support
// @access  Public
router.get('/help', (req, res) => {
  res.render('help/index', {
    title: 'Help & Support - Paavai Feedback System',
    user: req.session.user || null
  });
});

module.exports = router;