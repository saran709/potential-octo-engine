const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { executeQuery } = require('../config/database');

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Hash password
const hashPassword = async (password) => {
  const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
  return await bcrypt.hash(password, saltRounds);
};

// Compare password
const comparePassword = async (password, hashedPassword) => {
  return await bcrypt.compare(password, hashedPassword);
};

// Generate random password
const generateRandomPassword = (length = 8) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

// Validate email format
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate password strength
const validatePassword = (password) => {
  const errors = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

// Check if user exists
const userExists = async (email, userId = null) => {
  let query = 'SELECT id FROM users WHERE email = ?';
  let params = [email];
  
  if (userId) {
    query += ' OR user_id = ?';
    params.push(userId);
  }
  
  const result = await executeQuery(query, params);
  return result.length > 0;
};

// Get user by email
const getUserByEmail = async (email) => {
  const result = await executeQuery(
    `SELECT u.*, i.name as institution_name, d.name as department_name 
     FROM users u 
     LEFT JOIN institutions i ON u.institution_id = i.id 
     LEFT JOIN departments d ON u.department_id = d.id 
     WHERE u.email = ? AND u.status = 'active'`,
    [email]
  );
  
  return result.length > 0 ? result[0] : null;
};

// Get user by ID
const getUserById = async (userId) => {
  const result = await executeQuery(
    `SELECT u.*, i.name as institution_name, d.name as department_name 
     FROM users u 
     LEFT JOIN institutions i ON u.institution_id = i.id 
     LEFT JOIN departments d ON u.department_id = d.id 
     WHERE u.id = ? AND u.status = 'active'`,
    [userId]
  );
  
  return result.length > 0 ? result[0] : null;
};

// Update last login
const updateLastLogin = async (userId) => {
  await executeQuery(
    'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
    [userId]
  );
};

// Create user session data
const createUserSession = (user) => {
  return {
    id: user.id,
    user_id: user.user_id,
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    role: user.role,
    institution_id: user.institution_id,
    institution_name: user.institution_name,
    department_id: user.department_id,
    department_name: user.department_name,
    academic_year: user.academic_year,
    semester: user.semester
  };
};

// Generate user ID based on role and institution
const generateUserId = async (role, institutionId, departmentCode = null) => {
  let prefix = '';
  
  switch (role) {
    case 'student':
      prefix = departmentCode ? departmentCode.toUpperCase() : 'STU';
      break;
    case 'faculty':
      prefix = 'FAC';
      break;
    case 'admin':
      prefix = 'ADM';
      break;
    default:
      prefix = 'USR';
  }
  
  // Get the current year
  const year = new Date().getFullYear().toString().slice(-2);
  
  // Find the next available number
  const result = await executeQuery(
    'SELECT user_id FROM users WHERE user_id LIKE ? ORDER BY user_id DESC LIMIT 1',
    [`${prefix}${year}%`]
  );
  
  let nextNumber = 1;
  if (result.length > 0) {
    const lastUserId = result[0].user_id;
    const lastNumber = parseInt(lastUserId.slice(-3));
    nextNumber = lastNumber + 1;
  }
  
  return `${prefix}${year}${nextNumber.toString().padStart(3, '0')}`;
};

// Sanitize user data for response
const sanitizeUser = (user) => {
  const sanitized = { ...user };
  delete sanitized.password_hash;
  return sanitized;
};

module.exports = {
  generateToken,
  hashPassword,
  comparePassword,
  generateRandomPassword,
  isValidEmail,
  validatePassword,
  userExists,
  getUserByEmail,
  getUserById,
  updateLastLogin,
  createUserSession,
  generateUserId,
  sanitizeUser
};