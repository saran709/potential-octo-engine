const nodemailer = require('nodemailer');
const db = require('../config/database');
const cron = require('node-cron');

/**
 * Notification Service
 * Handles email notifications and reminders for the feedback system
 */

// Email configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Email templates
const emailTemplates = {
  cycleStart: {
    subject: 'New Feedback Cycle Started - {{ cycleName }}',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #007bff; color: white; padding: 20px; text-align: center;">
          <h1>{{ institutionName }}</h1>
          <h2>Feedback System</h2>
        </div>
        <div style="padding: 20px;">
          <h3>New Feedback Cycle: {{ cycleName }}</h3>
          <p>Dear {{ userName }},</p>
          <p>A new feedback cycle has started and is now available for your participation.</p>
          
          <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h4>Cycle Details:</h4>
            <ul>
              <li><strong>Name:</strong> {{ cycleName }}</li>
              <li><strong>Academic Year:</strong> {{ academicYear }}</li>
              <li><strong>Semester:</strong> {{ semester }}</li>
              <li><strong>Start Date:</strong> {{ startDate }}</li>
              <li><strong>End Date:</strong> {{ endDate }}</li>
            </ul>
          </div>
          
          <p>Please log in to the feedback system to submit your feedback for the enrolled courses.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{ loginUrl }}" style="background-color: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">
              Submit Feedback Now
            </a>
          </div>
          
          <p style="font-size: 12px; color: #666;">
            If you have any questions, please contact your academic administrator.
          </p>
        </div>
      </div>
    `
  },
  
  reminderEmail: {
    subject: 'Reminder: Complete Your Feedback - {{ cycleName }}',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #ffc107; color: #212529; padding: 20px; text-align: center;">
          <h1>{{ institutionName }}</h1>
          <h2>Feedback Reminder</h2>
        </div>
        <div style="padding: 20px;">
          <h3>Reminder: {{ cycleName }}</h3>
          <p>Dear {{ userName }},</p>
          <p>This is a friendly reminder that the feedback cycle <strong>{{ cycleName }}</strong> is still open and awaiting your input.</p>
          
          <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h4>⏰ Time Remaining:</h4>
            <p>The feedback cycle ends on <strong>{{ endDate }}</strong>. Please complete your feedback before this deadline.</p>
          </div>
          
          <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h4>Pending Courses:</h4>
            <p>{{ pendingCourses }}</p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{ loginUrl }}" style="background-color: #ffc107; color: #212529; padding: 12px 30px; text-decoration: none; border-radius: 5px;">
              Complete Feedback
            </a>
          </div>
          
          <p style="font-size: 12px; color: #666;">
            Your feedback is valuable to us and helps improve the quality of education.
          </p>
        </div>
      </div>
    `
  },
  
  cycleEnd: {
    subject: 'Feedback Cycle Completed - {{ cycleName }}',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #28a745; color: white; padding: 20px; text-align: center;">
          <h1>{{ institutionName }}</h1>
          <h2>Feedback Cycle Completed</h2>
        </div>
        <div style="padding: 20px;">
          <h3>{{ cycleName }} - Completed</h3>
          <p>Dear {{ userName }},</p>
          <p>The feedback cycle <strong>{{ cycleName }}</strong> has been completed successfully.</p>
          
          <div style="background-color: #d4edda; border: 1px solid #c3e6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h4>📊 Summary:</h4>
            <ul>
              <li>Total Responses: {{ totalResponses }}</li>
              <li>Participation Rate: {{ participationRate }}%</li>
              <li>Courses Evaluated: {{ coursesEvaluated }}</li>
            </ul>
          </div>
          
          <p>Thank you for your participation in this feedback cycle. Your input is valuable for continuous improvement.</p>
          
          <p style="font-size: 12px; color: #666;">
            Reports and analytics will be available to authorized personnel through the admin dashboard.
          </p>
        </div>
      </div>
    `
  },
  
  lowParticipation: {
    subject: 'Alert: Low Participation in {{ cycleName }}',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #dc3545; color: white; padding: 20px; text-align: center;">
          <h1>{{ institutionName }}</h1>
          <h2>Low Participation Alert</h2>
        </div>
        <div style="padding: 20px;">
          <h3>Alert: {{ cycleName }}</h3>
          <p>Dear Administrator,</p>
          <p>The current participation rate for <strong>{{ cycleName }}</strong> is below the expected threshold.</p>
          
          <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h4>⚠️ Current Statistics:</h4>
            <ul>
              <li>Participation Rate: {{ participationRate }}%</li>
              <li>Total Responses: {{ totalResponses }}</li>
              <li>Expected Responses: {{ expectedResponses }}</li>
              <li>Days Remaining: {{ daysRemaining }}</li>
            </ul>
          </div>
          
          <p><strong>Recommended Actions:</strong></p>
          <ul>
            <li>Send reminder emails to students</li>
            <li>Coordinate with faculty to encourage participation</li>
            <li>Consider extending the feedback period if necessary</li>
          </ul>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{ dashboardUrl }}" style="background-color: #dc3545; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">
              View Dashboard
            </a>
          </div>
        </div>
      </div>
    `
  }
};

// Send email notification
async function sendEmail(to, template, variables) {
  try {
    let { subject, html } = emailTemplates[template];
    
    // Replace template variables
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{ ${key} }}`, 'g');
      subject = subject.replace(regex, value);
      html = html.replace(regex, value);
    }
    
    const mailOptions = {
      from: `"${process.env.APP_NAME || 'Paavai Feedback System'}" <${process.env.SMTP_USER}>`,
      to: to,
      subject: subject,
      html: html
    };
    
    const result = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', result.messageId);
    
    // Log the email in database
    await logNotification(to, template, subject, 'email', 'sent');
    
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    await logNotification(to, template, subject, 'email', 'failed', error.message);
    return { success: false, error: error.message };
  }
}

// Log notification in database
async function logNotification(recipient, type, subject, channel, status, errorMessage = null) {
  try {
    await db.execute(
      `INSERT INTO notification_logs (recipient, type, subject, channel, status, error_message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [recipient, type, subject, channel, status, errorMessage]
    );
  } catch (error) {
    console.error('Error logging notification:', error);
  }
}

// Send cycle start notifications
async function sendCycleStartNotifications(cycleId) {
  try {
    // Get cycle details
    const [cycles] = await db.execute(
      `SELECT fc.*, i.name as institution_name 
       FROM feedback_cycles fc
       JOIN institutions i ON fc.institution_id = i.id
       WHERE fc.id = ?`,
      [cycleId]
    );
    
    if (cycles.length === 0) {
      throw new Error('Cycle not found');
    }
    
    const cycle = cycles[0];
    
    // Get all students in the institution
    const [students] = await db.execute(
      `SELECT DISTINCT u.email, u.full_name
       FROM users u
       JOIN course_enrollments ce ON u.id = ce.student_id
       WHERE u.institution_id = ? AND u.role = 'student' AND u.is_active = true
         AND ce.academic_year = ? AND ce.semester = ?`,
      [cycle.institution_id, cycle.academic_year, cycle.semester]
    );
    
    const variables = {
      institutionName: cycle.institution_name,
      cycleName: cycle.name,
      academicYear: cycle.academic_year,
      semester: cycle.semester,
      startDate: new Date(cycle.start_date).toLocaleDateString(),
      endDate: new Date(cycle.end_date).toLocaleDateString(),
      loginUrl: `${process.env.APP_URL || 'http://localhost:3000'}/student/feedback`
    };
    
    // Send emails to all students
    const emailPromises = students.map(student => {
      const studentVariables = { ...variables, userName: student.full_name };
      return sendEmail(student.email, 'cycleStart', studentVariables);
    });
    
    await Promise.all(emailPromises);
    console.log(`Cycle start notifications sent to ${students.length} students`);
    
  } catch (error) {
    console.error('Error sending cycle start notifications:', error);
  }
}

// Send reminder notifications
async function sendReminderNotifications(cycleId) {
  try {
    // Get cycle details
    const [cycles] = await db.execute(
      `SELECT fc.*, i.name as institution_name 
       FROM feedback_cycles fc
       JOIN institutions i ON fc.institution_id = i.id
       WHERE fc.id = ? AND fc.status = 'active'`,
      [cycleId]
    );
    
    if (cycles.length === 0) {
      return;
    }
    
    const cycle = cycles[0];
    
    // Get students who haven't completed feedback
    const [pendingStudents] = await db.execute(
      `SELECT DISTINCT u.email, u.full_name, u.id,
              GROUP_CONCAT(CONCAT(c.name, ' (', c.code, ')') SEPARATOR ', ') as pending_courses
       FROM users u
       JOIN course_enrollments ce ON u.id = ce.student_id
       JOIN courses c ON ce.course_id = c.id
       LEFT JOIN feedback_responses fr ON u.id = fr.student_id AND fr.cycle_id = ? AND fr.course_id = c.id
       WHERE u.institution_id = ? AND u.role = 'student' AND u.is_active = true
         AND ce.academic_year = ? AND ce.semester = ?
         AND fr.id IS NULL
       GROUP BY u.id`,
      [cycleId, cycle.institution_id, cycle.academic_year, cycle.semester]
    );
    
    const variables = {
      institutionName: cycle.institution_name,
      cycleName: cycle.name,
      endDate: new Date(cycle.end_date).toLocaleDateString(),
      loginUrl: `${process.env.APP_URL || 'http://localhost:3000'}/student/feedback`
    };
    
    // Send reminder emails
    const emailPromises = pendingStudents.map(student => {
      const studentVariables = {
        ...variables,
        userName: student.full_name,
        pendingCourses: student.pending_courses
      };
      return sendEmail(student.email, 'reminderEmail', studentVariables);
    });
    
    await Promise.all(emailPromises);
    console.log(`Reminder notifications sent to ${pendingStudents.length} students`);
    
  } catch (error) {
    console.error('Error sending reminder notifications:', error);
  }
}

// Send cycle completion notifications
async function sendCycleCompletionNotifications(cycleId) {
  try {
    // Get cycle statistics
    const [cycles] = await db.execute(
      `SELECT fc.*, i.name as institution_name,
              COUNT(DISTINCT fr.student_id) as total_responses,
              COUNT(DISTINCT fr.course_id) as courses_evaluated,
              COUNT(DISTINCT u.id) as total_students,
              ROUND((COUNT(DISTINCT fr.student_id) / COUNT(DISTINCT u.id)) * 100, 2) as participation_rate
       FROM feedback_cycles fc
       JOIN institutions i ON fc.institution_id = i.id
       LEFT JOIN feedback_responses fr ON fc.id = fr.cycle_id
       LEFT JOIN users u ON fc.institution_id = u.institution_id AND u.role = 'student'
       WHERE fc.id = ?
       GROUP BY fc.id`,
      [cycleId]
    );
    
    if (cycles.length === 0) {
      return;
    }
    
    const cycle = cycles[0];
    
    // Get administrators
    const [admins] = await db.execute(
      `SELECT email, full_name 
       FROM users 
       WHERE institution_id = ? AND role IN ('admin', 'super_admin') AND is_active = true`,
      [cycle.institution_id]
    );
    
    const variables = {
      institutionName: cycle.institution_name,
      cycleName: cycle.name,
      totalResponses: cycle.total_responses,
      participationRate: cycle.participation_rate || 0,
      coursesEvaluated: cycle.courses_evaluated
    };
    
    // Send emails to administrators
    const emailPromises = admins.map(admin => {
      const adminVariables = { ...variables, userName: admin.full_name };
      return sendEmail(admin.email, 'cycleEnd', adminVariables);
    });
    
    await Promise.all(emailPromises);
    console.log(`Cycle completion notifications sent to ${admins.length} administrators`);
    
  } catch (error) {
    console.error('Error sending cycle completion notifications:', error);
  }
}

// Check for low participation and send alerts
async function checkLowParticipation() {
  try {
    const participationThreshold = 50; // 50% minimum participation
    
    // Get active cycles with low participation
    const [lowParticipationCycles] = await db.execute(
      `SELECT fc.id, fc.name, fc.institution_id, i.name as institution_name, fc.end_date,
              COUNT(DISTINCT fr.student_id) as total_responses,
              COUNT(DISTINCT u.id) as total_students,
              ROUND((COUNT(DISTINCT fr.student_id) / COUNT(DISTINCT u.id)) * 100, 2) as participation_rate,
              DATEDIFF(fc.end_date, NOW()) as days_remaining
       FROM feedback_cycles fc
       JOIN institutions i ON fc.institution_id = i.id
       LEFT JOIN feedback_responses fr ON fc.id = fr.cycle_id
       LEFT JOIN users u ON fc.institution_id = u.institution_id AND u.role = 'student'
       WHERE fc.status = 'active' AND fc.end_date > NOW()
       GROUP BY fc.id
       HAVING participation_rate < ? AND days_remaining <= 3`,
      [participationThreshold]
    );
    
    for (const cycle of lowParticipationCycles) {
      // Check if alert was already sent in the last 24 hours
      const [recentAlerts] = await db.execute(
        `SELECT id FROM notification_logs 
         WHERE type = 'lowParticipation' AND subject LIKE ? 
         AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
        [`%${cycle.name}%`]
      );
      
      if (recentAlerts.length === 0) {
        // Get administrators for this institution
        const [admins] = await db.execute(
          `SELECT email, full_name 
           FROM users 
           WHERE institution_id = ? AND role IN ('admin', 'super_admin') AND is_active = true`,
          [cycle.institution_id]
        );
        
        const variables = {
          institutionName: cycle.institution_name,
          cycleName: cycle.name,
          participationRate: cycle.participation_rate || 0,
          totalResponses: cycle.total_responses,
          expectedResponses: cycle.total_students,
          daysRemaining: cycle.days_remaining,
          dashboardUrl: `${process.env.APP_URL || 'http://localhost:3000'}/admin/dashboard`
        };
        
        // Send alert emails
        const emailPromises = admins.map(admin => {
          const adminVariables = { ...variables, userName: admin.full_name };
          return sendEmail(admin.email, 'lowParticipation', adminVariables);
        });
        
        await Promise.all(emailPromises);
        console.log(`Low participation alert sent for cycle: ${cycle.name}`);
      }
    }
  } catch (error) {
    console.error('Error checking low participation:', error);
  }
}

// Schedule automated tasks
function scheduleNotifications() {
  // Check for low participation daily at 9 AM
  cron.schedule('0 9 * * *', () => {
    console.log('Running daily participation check...');
    checkLowParticipation();
  });
  
  // Send reminders every Monday at 10 AM for active cycles
  cron.schedule('0 10 * * 1', async () => {
    console.log('Running weekly reminder check...');
    try {
      const [activeCycles] = await db.execute(
        `SELECT id FROM feedback_cycles 
         WHERE status = 'active' AND end_date > NOW() 
         AND DATEDIFF(end_date, NOW()) <= 7`
      );
      
      for (const cycle of activeCycles) {
        await sendReminderNotifications(cycle.id);
      }
    } catch (error) {
      console.error('Error in weekly reminder job:', error);
    }
  });
  
  console.log('Notification schedules initialized');
}

module.exports = {
  sendEmail,
  sendCycleStartNotifications,
  sendReminderNotifications,
  sendCycleCompletionNotifications,
  checkLowParticipation,
  scheduleNotifications
};