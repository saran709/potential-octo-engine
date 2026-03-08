# Paavai Feedback System

A comprehensive, enterprise-grade feedback management system designed specifically for Paavai Institutions. This system provides robust multi-institutional support, role-based access control, anonymous feedback collection, and advanced analytics capabilities.

## 🌟 Key Features

### Multi-Institutional Support
- **Hierarchical Structure:** Supports multiple institutions, departments, and courses
- **Data Isolation:** Each institution's data is completely isolated
- **Centralized Management:** Super admins can manage across institutions

### Role-Based Access Control
- **Student Portal:** Course enrollment, feedback submission, progress tracking
- **Faculty Dashboard:** Course management, feedback review, performance insights
- **Admin Interface:** Cycle management, user administration, detailed reporting
- **Super Admin:** Cross-institutional oversight and system management

### Advanced Feedback Management
- **Flexible Question Bank:** Rating scales, text responses, multiple choice questions
- **Dynamic Cycle Configuration:** Academic year/semester support, custom date ranges
- **Anonymous Collection:** Student privacy protection with audit trails
- **Real-time Monitoring:** Participation tracking and completion status

### Comprehensive Analytics
- **Interactive Dashboards:** Chart.js powered visualizations
- **Multi-level Reporting:** Faculty, course, department, and institutional analytics
- **Comparative Analysis:** Cross-semester and cross-course comparisons
- **Export Capabilities:** Excel and PDF report generation

### Automated Notification System
- **SMTP Integration:** Professional email notifications
- **Scheduled Reminders:** Automatic participation reminders
- **Alert System:** Low participation warnings for administrators
- **Notification Logs:** Complete email tracking and status monitoring

## 🛠️ Technology Stack

### Backend Infrastructure
- **Runtime:** Node.js v14+
- **Framework:** Express.js v4.18+
- **Database:** MySQL v8.0+ with connection pooling
- **Authentication:** JWT tokens with bcrypt encryption
- **Session Management:** Express-session with secure cookies

### Frontend & UI
- **Template Engine:** EJS with server-side rendering
- **CSS Framework:** Bootstrap 5 with responsive design
- **Charts & Visualization:** Chart.js v4+
- **Icons:** Bootstrap Icons
- **Forms:** Client-side validation with server-side security

### Security & Performance
- **Security:** Helmet.js, CORS, rate limiting, input validation
- **Compression:** Response compression for improved performance
- **Logging:** Morgan HTTP request logging
- **Error Handling:** Comprehensive error management and user feedback

### Email & Notifications
- **Email Service:** Nodemailer with SMTP support
- **Scheduling:** Node-cron for automated tasks
- **Templates:** HTML email templates with institutional branding

## 📋 System Requirements

### Server Requirements
- **Node.js:** Version 14.0.0 or higher
- **MySQL:** Version 8.0 or higher
- **Memory:** Minimum 2GB RAM (4GB recommended)
- **Storage:** 10GB minimum for application and logs

### Client Requirements
- **Modern Web Browser:** Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
- **JavaScript:** Must be enabled
- **Screen Resolution:** 1024x768 minimum (responsive design)

## 🚀 Installation & Setup

### 1. Clone Repository
```bash
git clone https://github.com/paavai/feedback-system.git
cd feedback-system
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Database Setup
```bash
# Create MySQL database
mysql -u root -p -e "CREATE DATABASE paavai_feedback CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# Run migrations to create tables
npm run migrate

# Seed sample data (optional)
npm run seed
```

### 4. Environment Configuration
```bash
# Copy environment template
cp .env.example .env

# Edit .env file with your configuration
nano .env
```

### 5. Start Application
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## ⚙️ Environment Configuration

### Required Environment Variables

```bash
# Application
NODE_ENV=production
PORT=3000
APP_NAME=Paavai Feedback System
APP_URL=https://feedback.paavai.edu.in

# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=paavai_feedback
DB_USER=your_db_user
DB_PASS=your_secure_password

# Security
JWT_SECRET=your_super_secure_jwt_secret_key_here
SESSION_SECRET=your_session_secret_key_here
BCRYPT_ROUNDS=12

# Email Configuration
SMTP_HOST=smtp.paavai.edu.in
SMTP_PORT=587
SMTP_USER=feedback@paavai.edu.in
SMTP_PASS=your_email_password
FROM_EMAIL=noreply@paavai.edu.in
ENABLE_NOTIFICATIONS=true

# Security & Performance
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100
MAX_FILE_SIZE=5242880
```

### Optional Configuration
```bash
# SMS Integration (if available)
SMS_API_KEY=your_sms_api_key
SMS_API_URL=your_sms_provider_url

# Advanced Database Settings
DB_CONNECTION_LIMIT=10
DB_QUEUE_LIMIT=0

# File Upload Settings
UPLOAD_PATH=./uploads
ALLOWED_FILE_TYPES=pdf,doc,docx,xls,xlsx
```

## 📊 Database Schema

The system uses a comprehensive 15-table schema:

### Core Tables
- **institutions:** Multi-institution support
- **departments:** Academic department structure
- **users:** All system users with role-based access
- **courses:** Course management and faculty assignment

### Feedback System
- **feedback_cycles:** Configurable feedback periods
- **questions:** Flexible question bank
- **cycle_questions:** Dynamic question assignment
- **feedback_responses:** Anonymous student responses
- **feedback_submissions:** Submission tracking

### System Management
- **course_enrollments:** Student-course relationships
- **faculty_courses:** Faculty-course assignments
- **notifications:** In-app notification system
- **notification_logs:** Email delivery tracking
- **audit_logs:** Complete system audit trail
- **system_settings:** Configurable system parameters

## 🔐 Security Features

### Authentication & Authorization
- **JWT Tokens:** Secure, stateless authentication
- **Password Security:** bcrypt with configurable rounds
- **Role-Based Access:** Four-tier permission system
- **Session Management:** Secure session handling

### Data Protection
- **Input Validation:** Joi and express-validator
- **SQL Injection Prevention:** Parameterized queries
- **XSS Protection:** Helmet.js security headers
- **CSRF Protection:** Built-in request verification

### Privacy & Compliance
- **Anonymous Feedback:** Student identity protection
- **Data Isolation:** Institution-specific data separation
- **Audit Logging:** Complete activity tracking
- **Secure File Handling:** Upload validation and sanitization

## 📈 API Documentation

### Authentication Endpoints
```bash
POST /api/auth/login          # User authentication
POST /api/auth/logout         # Session termination
POST /api/auth/refresh        # Token refresh
GET  /api/auth/profile        # User profile data
```

### Admin Management
```bash
GET    /api/admin/dashboard           # Admin dashboard data
GET    /api/admin/cycles              # Feedback cycles
POST   /api/admin/cycles              # Create new cycle
PUT    /api/admin/cycles/:id          # Update cycle
DELETE /api/admin/cycles/:id          # Delete cycle
GET    /api/admin/users               # User management
POST   /api/admin/users               # Create user
```

### Student Interface
```bash
GET  /api/student/courses             # Enrolled courses
GET  /api/student/cycles              # Active feedback cycles
POST /api/student/feedback            # Submit feedback
GET  /api/student/submissions         # Submission history
```

### Reporting & Analytics
```bash
GET /api/reports/cycle/:id/summary    # Cycle summary report
GET /api/reports/faculty/:id          # Faculty performance
GET /api/reports/course/:id           # Course analysis
GET /api/reports/department/:id       # Department overview
GET /api/reports/comparative          # Comparative analysis
```

### Notification Management
```bash
POST /api/notifications/cycle-start/:id    # Send cycle start emails
POST /api/notifications/reminder/:id       # Send reminder emails
POST /api/notifications/cycle-end/:id      # Send completion emails
GET  /api/notifications/logs               # Notification history
GET  /api/notifications/stats              # Email statistics
```

## 🎨 User Interface

### Admin Dashboard
- **Responsive Design:** Bootstrap 5 with mobile-first approach
- **Interactive Charts:** Real-time data visualization
- **Navigation:** Intuitive sidebar with role-based menu items
- **Forms:** Client-side validation with user-friendly feedback

### Student Portal
- **Clean Interface:** Simplified design focused on ease of use
- **Progress Tracking:** Visual indicators for completion status
- **Anonymous Security:** No personal data visible during feedback
- **Accessibility:** WCAG 2.1 compliant design elements

### Faculty Interface
- **Performance Insights:** Personal analytics dashboard
- **Course Management:** Streamlined course administration
- **Feedback Review:** Aggregated feedback visualization
- **Reporting Tools:** Custom report generation

## 🔧 Deployment

### Development Deployment
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Access application
http://localhost:3000
```

### Production Deployment

#### Using PM2 (Recommended)
```bash
# Install PM2 globally
npm install -g pm2

# Start application with PM2
pm2 start ecosystem.config.js

# Monitor application
pm2 monit

# Setup auto-restart on system reboot
pm2 startup
pm2 save
```

#### Using Docker
```dockerfile
# Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
# Build and run Docker container
docker build -t paavai-feedback .
docker run -d -p 3000:3000 --env-file .env paavai-feedback
```

#### Nginx Configuration
```nginx
server {
    listen 80;
    server_name feedback.paavai.edu.in;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### SSL/TLS Configuration
```bash
# Install Certbot for Let's Encrypt
sudo apt install certbot python3-certbot-nginx

# Obtain SSL certificate
sudo certbot --nginx -d feedback.paavai.edu.in

# Auto-renewal setup
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

## 🧪 Testing

### Running Tests
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test suite
npm run test:auth
npm run test:api
npm run test:integration
```

### Test Categories
- **Unit Tests:** Individual function testing
- **Integration Tests:** API endpoint testing
- **Security Tests:** Authentication and authorization
- **Database Tests:** Data integrity and relationships

## 📝 Maintenance

### Regular Maintenance Tasks
```bash
# Database backup
mysqldump -u root -p paavai_feedback > backup_$(date +%Y%m%d).sql

# Log rotation
npm run logs:rotate

# Security updates
npm audit
npm update

# Performance monitoring
npm run monitor:performance
```

### Monitoring & Logging
- **Application Logs:** Morgan HTTP request logging
- **Error Tracking:** Comprehensive error logging with stack traces
- **Performance Metrics:** Response time and memory usage monitoring
- **Email Delivery:** Complete notification tracking and status monitoring

## 🤝 Contributing

### Development Workflow
1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Submit pull request

### Code Standards
- **ESLint:** JavaScript linting and formatting
- **Prettier:** Code formatting consistency
- **JSDoc:** Comprehensive function documentation
- **Testing:** Minimum 80% code coverage requirement

## 📞 Support

### Technical Support
- **Email:** support@paavai.edu.in
- **Documentation:** [System Wiki](https://wiki.paavai.edu.in/feedback)
- **Issue Tracking:** [GitHub Issues](https://github.com/paavai/feedback-system/issues)

### Training & Resources
- **User Manual:** Available in `/docs/user-manual.pdf`
- **Admin Guide:** Available in `/docs/admin-guide.pdf`
- **API Reference:** Available at `/api/docs` when server is running
- **Video Tutorials:** [YouTube Channel](https://youtube.com/paavaitech)

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Paavai Institutions** - Project sponsorship and requirements
- **Development Team** - System architecture and implementation
- **Beta Testers** - Faculty and students who provided valuable feedback
- **Open Source Community** - Libraries and frameworks that made this possible

---

**© 2025 Paavai Institutions. All rights reserved.**