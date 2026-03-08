const { executeQuery, executeTransaction } = require('../config/database');

// Database schema creation script
const createTables = async () => {
  const tables = [
    // 1. Institutions table
    `CREATE TABLE IF NOT EXISTS institutions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL,
      code VARCHAR(50) UNIQUE NOT NULL,
      address TEXT,
      phone VARCHAR(20),
      email VARCHAR(100),
      website VARCHAR(255),
      logo_url VARCHAR(255),
      status ENUM('active', 'inactive') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,

    // 2. Departments table
    `CREATE TABLE IF NOT EXISTS departments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      institution_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      code VARCHAR(50) NOT NULL,
      head_of_department VARCHAR(255),
      email VARCHAR(100),
      phone VARCHAR(20),
      status ENUM('active', 'inactive') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      UNIQUE KEY unique_dept_code (institution_id, code)
    )`,

    // 3. Users table (students, faculty, admin)
    `CREATE TABLE IF NOT EXISTS users (
      id INT PRIMARY KEY AUTO_INCREMENT,
      institution_id INT NOT NULL,
      department_id INT,
      user_id VARCHAR(50) UNIQUE NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100) NOT NULL,
      phone VARCHAR(20),
      role ENUM('student', 'faculty', 'admin', 'super_admin') NOT NULL,
      academic_year VARCHAR(10),
      semester INT,
      year_of_study INT,
      section VARCHAR(10),
      registration_number VARCHAR(50),
      employee_id VARCHAR(50),
      designation VARCHAR(100),
      qualification VARCHAR(255),
      profile_picture VARCHAR(255),
      last_login TIMESTAMP NULL,
      email_verified BOOLEAN DEFAULT FALSE,
      status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
      INDEX idx_user_role (role),
      INDEX idx_user_status (status),
      INDEX idx_academic_year (academic_year)
    )`,

    // 4. Courses table
    `CREATE TABLE IF NOT EXISTS courses (
      id INT PRIMARY KEY AUTO_INCREMENT,
      institution_id INT NOT NULL,
      department_id INT NOT NULL,
      course_code VARCHAR(50) NOT NULL,
      course_name VARCHAR(255) NOT NULL,
      course_type ENUM('theory', 'practical', 'project', 'seminar') DEFAULT 'theory',
      credits INT DEFAULT 3,
      semester INT NOT NULL,
      academic_year VARCHAR(10) NOT NULL,
      is_elective BOOLEAN DEFAULT FALSE,
      description TEXT,
      status ENUM('active', 'inactive') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
      UNIQUE KEY unique_course (institution_id, department_id, course_code, academic_year, semester)
    )`,

    // 5. Faculty-Course mapping
    `CREATE TABLE IF NOT EXISTS faculty_courses (
      id INT PRIMARY KEY AUTO_INCREMENT,
      faculty_id INT NOT NULL,
      course_id INT NOT NULL,
      academic_year VARCHAR(10) NOT NULL,
      semester INT NOT NULL,
      section VARCHAR(10),
      is_primary_instructor BOOLEAN DEFAULT TRUE,
      assigned_date DATE,
      status ENUM('active', 'inactive') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      UNIQUE KEY unique_faculty_course (faculty_id, course_id, academic_year, semester, section)
    )`,

    // 6. Student-Course enrollment
    `CREATE TABLE IF NOT EXISTS student_enrollments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      student_id INT NOT NULL,
      course_id INT NOT NULL,
      academic_year VARCHAR(10) NOT NULL,
      semester INT NOT NULL,
      enrollment_date DATE,
      status ENUM('enrolled', 'dropped', 'completed') DEFAULT 'enrolled',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      UNIQUE KEY unique_student_course (student_id, course_id, academic_year, semester)
    )`,

    // 7. Feedback cycles
    `CREATE TABLE IF NOT EXISTS feedback_cycles (
      id INT PRIMARY KEY AUTO_INCREMENT,
      institution_id INT NOT NULL,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      academic_year VARCHAR(10) NOT NULL,
      semester INT NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      is_active BOOLEAN DEFAULT TRUE,
      allow_anonymous BOOLEAN DEFAULT TRUE,
      reminder_enabled BOOLEAN DEFAULT TRUE,
      reminder_days_before INT DEFAULT 3,
      department_ids JSON,
      course_ids JSON,
      notification_sent BOOLEAN DEFAULT FALSE,
      created_by INT NOT NULL,
      status ENUM('draft', 'active', 'closed', 'archived') DEFAULT 'draft',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
      INDEX idx_cycle_dates (start_date, end_date),
      INDEX idx_cycle_status (status)
    )`,

    // 8. Feedback questions
    `CREATE TABLE IF NOT EXISTS questions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      institution_id INT NOT NULL,
      category VARCHAR(100) NOT NULL,
      question_text TEXT NOT NULL,
      question_type ENUM('likert', 'rating', 'text', 'boolean', 'multiple_choice') NOT NULL,
      response_options JSON,
      is_required BOOLEAN DEFAULT TRUE,
      order_index INT DEFAULT 0,
      applicable_to ENUM('all', 'theory', 'practical', 'project') DEFAULT 'all',
      status ENUM('active', 'inactive') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      INDEX idx_question_category (category),
      INDEX idx_question_type (question_type)
    )`,

    // 9. Feedback cycle questions mapping
    `CREATE TABLE IF NOT EXISTS cycle_questions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      cycle_id INT NOT NULL,
      question_id INT NOT NULL,
      is_mandatory BOOLEAN DEFAULT TRUE,
      order_index INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (cycle_id) REFERENCES feedback_cycles(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      UNIQUE KEY unique_cycle_question (cycle_id, question_id)
    )`,

    // 10. Feedback responses
    `CREATE TABLE IF NOT EXISTS feedback_responses (
      id INT PRIMARY KEY AUTO_INCREMENT,
      cycle_id INT NOT NULL,
      student_id INT NOT NULL,
      faculty_id INT NOT NULL,
      course_id INT NOT NULL,
      question_id INT NOT NULL,
      response_value TEXT,
      numeric_value DECIMAL(3,2),
      response_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      is_anonymous BOOLEAN DEFAULT TRUE,
      ip_address VARCHAR(45),
      user_agent TEXT,
      session_id VARCHAR(255),
      FOREIGN KEY (cycle_id) REFERENCES feedback_cycles(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      INDEX idx_response_cycle (cycle_id),
      INDEX idx_response_faculty (faculty_id),
      INDEX idx_response_student (student_id),
      INDEX idx_response_date (response_date)
    )`,

    // 11. Feedback submissions tracking
    `CREATE TABLE IF NOT EXISTS feedback_submissions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      cycle_id INT NOT NULL,
      student_id INT NOT NULL,
      faculty_id INT NOT NULL,
      course_id INT NOT NULL,
      submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      total_questions INT NOT NULL,
      completed_questions INT NOT NULL,
      is_completed BOOLEAN DEFAULT FALSE,
      completion_time_seconds INT,
      ip_address VARCHAR(45),
      user_agent TEXT,
      FOREIGN KEY (cycle_id) REFERENCES feedback_cycles(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      UNIQUE KEY unique_submission (cycle_id, student_id, faculty_id, course_id),
      INDEX idx_submission_status (is_completed),
      INDEX idx_submission_date (submission_date)
    )`,

    // 12. Notifications
    `CREATE TABLE IF NOT EXISTS notifications (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type ENUM('info', 'warning', 'success', 'error', 'reminder') DEFAULT 'info',
      category ENUM('feedback', 'system', 'reminder', 'announcement') DEFAULT 'system',
      is_read BOOLEAN DEFAULT FALSE,
      is_sent BOOLEAN DEFAULT FALSE,
      send_email BOOLEAN DEFAULT FALSE,
      send_sms BOOLEAN DEFAULT FALSE,
      scheduled_at TIMESTAMP NULL,
      sent_at TIMESTAMP NULL,
      metadata JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_notification_user (user_id),
      INDEX idx_notification_type (type),
      INDEX idx_notification_read (is_read)
    )`,

    // 13. Notification logs (for email tracking)
    `CREATE TABLE IF NOT EXISTS notification_logs (
      id INT PRIMARY KEY AUTO_INCREMENT,
      recipient VARCHAR(255) NOT NULL,
      type VARCHAR(50) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      channel ENUM('email', 'sms', 'push') DEFAULT 'email',
      status ENUM('sent', 'failed', 'pending') DEFAULT 'pending',
      error_message TEXT,
      message_id VARCHAR(255),
      metadata JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_notification_logs_recipient (recipient),
      INDEX idx_notification_logs_type (type),
      INDEX idx_notification_logs_status (status),
      INDEX idx_notification_logs_created (created_at)
    )`,

    // 14. Audit logs
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT,
      action VARCHAR(100) NOT NULL,
      table_name VARCHAR(100),
      record_id INT,
      old_values JSON,
      new_values JSON,
      ip_address VARCHAR(45),
      user_agent TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_audit_user (user_id),
      INDEX idx_audit_action (action),
      INDEX idx_audit_table (table_name),
      INDEX idx_audit_date (created_at)
    )`,

    // 15. System settings
    `CREATE TABLE IF NOT EXISTS system_settings (
      id INT PRIMARY KEY AUTO_INCREMENT,
      institution_id INT,
      setting_key VARCHAR(100) NOT NULL,
      setting_value TEXT,
      setting_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
      description TEXT,
      is_public BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      UNIQUE KEY unique_setting (institution_id, setting_key)
    )`
  ];

  try {
    console.log('🔄 Creating database tables...');
    
    for (let i = 0; i < tables.length; i++) {
      await executeQuery(tables[i]);
      console.log(`✅ Table ${i + 1}/${tables.length} created successfully`);
    }
    
    console.log('🎉 All database tables created successfully!');
    return true;
  } catch (error) {
    console.error('❌ Error creating tables:', error);
    throw error;
  }
};

module.exports = {
  createTables
};