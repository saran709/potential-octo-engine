# Deployment Guide

## Overview

This guide covers deploying the Paavai Feedback System in production environments.

## Prerequisites

### Server Requirements
- Ubuntu 20.04 LTS or later
- Node.js 14+ (recommended 18 LTS)
- MySQL 8.0+
- Nginx (for reverse proxy)
- SSL certificate
- Minimum 2GB RAM, 4GB recommended
- 20GB disk space

### Domain & DNS
- Domain name configured (e.g., feedback.paavai.edu.in)
- DNS A record pointing to server IP
- SSL certificate (Let's Encrypt or commercial)

## Step 1: Server Setup

### Update System
```bash
sudo apt update && sudo apt upgrade -y
```

### Install Node.js
```bash
# Install Node.js 18 LTS
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

### Install MySQL
```bash
sudo apt install mysql-server -y
sudo mysql_secure_installation
```

### Install Nginx
```bash
sudo apt install nginx -y
sudo systemctl enable nginx
sudo systemctl start nginx
```

### Install PM2
```bash
sudo npm install -g pm2
```

## Step 2: Database Setup

### Create Database
```bash
sudo mysql -u root -p
```

```sql
CREATE DATABASE paavai_feedback CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'feedback_user'@'localhost' IDENTIFIED BY 'secure_password_here';
GRANT ALL PRIVILEGES ON paavai_feedback.* TO 'feedback_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### Configure MySQL for Production
```bash
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
```

Add/modify these settings:
```ini
[mysqld]
innodb_buffer_pool_size = 1G
max_connections = 200
query_cache_size = 64M
query_cache_limit = 2M
slow_query_log = 1
slow_query_log_file = /var/log/mysql/slow.log
long_query_time = 2
```

Restart MySQL:
```bash
sudo systemctl restart mysql
```

## Step 3: Application Deployment

### Create Application User
```bash
sudo adduser feedback
sudo usermod -aG sudo feedback
```

### Deploy Application
```bash
# Switch to feedback user
sudo su - feedback

# Create application directory
mkdir -p /home/feedback/app
cd /home/feedback/app

# Clone repository (replace with your repository URL)
git clone https://github.com/paavai/feedback-system.git .

# Install dependencies
npm ci --only=production
```

### Environment Configuration
```bash
cp .env.example .env
nano .env
```

Configure production environment:
```bash
NODE_ENV=production
PORT=3000
APP_NAME=Paavai Feedback System
APP_URL=https://feedback.paavai.edu.in

# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=paavai_feedback
DB_USER=feedback_user
DB_PASS=secure_password_here

# Security - Generate strong secrets
JWT_SECRET=your_super_secure_jwt_secret_here_change_this
SESSION_SECRET=your_session_secret_here_change_this
BCRYPT_ROUNDS=12

# Email Configuration
SMTP_HOST=smtp.paavai.edu.in
SMTP_PORT=587
SMTP_USER=feedback@paavai.edu.in
SMTP_PASS=your_email_password
FROM_EMAIL=noreply@paavai.edu.in
ENABLE_NOTIFICATIONS=true

# Performance
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100
```

### Database Migration
```bash
npm run migrate
npm run seed  # Optional: Load sample data
```

## Step 4: PM2 Configuration

### Create PM2 Ecosystem File
```bash
nano ecosystem.config.js
```

```javascript
module.exports = {
  apps: [
    {
      name: 'paavai-feedback',
      script: './server.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      log_file: './logs/combined.log',
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      max_memory_restart: '1G',
      node_args: '--max-old-space-size=1024'
    }
  ]
};
```

### Create Logs Directory
```bash
mkdir -p logs
```

### Start Application with PM2
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Verify Application
```bash
pm2 status
pm2 logs paavai-feedback
```

## Step 5: Nginx Configuration

### Create Nginx Site Configuration
```bash
sudo nano /etc/nginx/sites-available/feedback.paavai.edu.in
```

```nginx
server {
    listen 80;
    server_name feedback.paavai.edu.in;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name feedback.paavai.edu.in;
    
    # SSL Configuration (will be added by Certbot)
    ssl_certificate /etc/letsencrypt/live/feedback.paavai.edu.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/feedback.paavai.edu.in/privkey.pem;
    
    # SSL Security Headers
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    
    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;
    
    # Gzip Compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied expired no-cache no-store private must-revalidate auth;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;
    
    # Rate Limiting
    limit_req_zone $binary_remote_addr zone=login:10m rate=10r/m;
    limit_req_zone $binary_remote_addr zone=api:10m rate=60r/m;
    
    # Main Application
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
        proxy_read_timeout 86400;
    }
    
    # API Rate Limiting
    location /api/ {
        limit_req zone=api burst=20 nodelay;
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Login Rate Limiting
    location /api/auth/login {
        limit_req zone=login burst=5 nodelay;
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Static Files with Caching
    location /css/ {
        proxy_pass http://localhost:3000;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    location /js/ {
        proxy_pass http://localhost:3000;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    location /images/ {
        proxy_pass http://localhost:3000;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Enable Site
```bash
sudo ln -s /etc/nginx/sites-available/feedback.paavai.edu.in /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## Step 6: SSL Certificate

### Install Certbot
```bash
sudo apt install certbot python3-certbot-nginx -y
```

### Obtain SSL Certificate
```bash
sudo certbot --nginx -d feedback.paavai.edu.in
```

### Setup Auto-renewal
```bash
sudo crontab -e
```

Add:
```bash
0 12 * * * /usr/bin/certbot renew --quiet
```

## Step 7: Firewall Configuration

### Configure UFW
```bash
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## Step 8: Monitoring & Logging

### Setup Log Rotation
```bash
sudo nano /etc/logrotate.d/paavai-feedback
```

```bash
/home/feedback/app/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    notifempty
    create 644 feedback feedback
    postrotate
        pm2 reload paavai-feedback
    endscript
}
```

### System Monitoring
```bash
# Install htop for system monitoring
sudo apt install htop -y

# Monitor PM2 processes
pm2 monit
```

## Step 9: Backup Strategy

### Database Backup Script
```bash
sudo nano /home/feedback/backup.sh
```

```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/feedback/backups"
DB_NAME="paavai_feedback"
DB_USER="feedback_user"
DB_PASS="secure_password_here"

# Create backup directory if it doesn't exist
mkdir -p $BACKUP_DIR

# Create database backup
mysqldump -u $DB_USER -p$DB_PASS $DB_NAME > $BACKUP_DIR/db_backup_$DATE.sql

# Compress backup
gzip $BACKUP_DIR/db_backup_$DATE.sql

# Remove backups older than 30 days
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete

echo "Backup completed: $BACKUP_DIR/db_backup_$DATE.sql.gz"
```

```bash
chmod +x /home/feedback/backup.sh
```

### Schedule Backups
```bash
crontab -e
```

Add:
```bash
0 2 * * * /home/feedback/backup.sh
```

## Step 10: Health Checks

### Create Health Check Script
```bash
nano /home/feedback/health-check.sh
```

```bash
#!/bin/bash
HEALTH_URL="https://feedback.paavai.edu.in/api/health"
STATUS=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL)

if [ $STATUS -ne 200 ]; then
    echo "Application unhealthy! Status: $STATUS"
    pm2 restart paavai-feedback
    echo "Application restarted"
fi
```

```bash
chmod +x /home/feedback/health-check.sh
```

### Schedule Health Checks
```bash
crontab -e
```

Add:
```bash
*/5 * * * * /home/feedback/health-check.sh
```

## Troubleshooting

### Common Issues

#### Application Won't Start
```bash
# Check PM2 logs
pm2 logs paavai-feedback

# Check disk space
df -h

# Check memory usage
free -h

# Restart application
pm2 restart paavai-feedback
```

#### Database Connection Issues
```bash
# Test database connection
mysql -u feedback_user -p paavai_feedback

# Check MySQL status
sudo systemctl status mysql

# Review MySQL logs
sudo tail -f /var/log/mysql/error.log
```

#### Nginx Issues
```bash
# Test nginx configuration
sudo nginx -t

# Check nginx status
sudo systemctl status nginx

# Review nginx logs
sudo tail -f /var/log/nginx/error.log
```

### Performance Optimization

#### Database Optimization
```sql
-- Add indexes for better performance
ALTER TABLE feedback_responses ADD INDEX idx_cycle_course (cycle_id, course_id);
ALTER TABLE users ADD INDEX idx_institution_role (institution_id, role);
ALTER TABLE audit_logs ADD INDEX idx_created_at (created_at);
```

#### Application Optimization
```bash
# Monitor application performance
pm2 monit

# Check memory usage
pm2 show paavai-feedback
```

## Security Considerations

### Regular Updates
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Node.js packages
npm audit
npm update
```

### Security Monitoring
```bash
# Check failed login attempts
sudo tail -f /var/log/auth.log

# Monitor application logs for errors
pm2 logs paavai-feedback --lines 100
```

### Firewall Rules
```bash
# Review current rules
sudo ufw status

# Check open ports
sudo netstat -tlnp
```

This deployment guide provides a comprehensive setup for production deployment. Adjust configurations based on your specific requirements and infrastructure.