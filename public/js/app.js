/**
 * Main JavaScript file for Paavai Feedback System
 * Contains common utilities and functions used across the application
 */

// Global app configuration
const App = {
    config: {
        apiBaseUrl: '/api',
        tokenKey: 'auth_token',
        alertTimeout: 5000
    },
    
    // Current user data
    user: null,
    
    // Initialize the application
    init() {
        this.setupEventListeners();
        this.setupAjaxDefaults();
        this.loadUserData();
    },
    
    // Setup global event listeners
    setupEventListeners() {
        // Auto-dismiss alerts
        document.addEventListener('DOMContentLoaded', () => {
            const alerts = document.querySelectorAll('.alert[data-auto-dismiss]');
            alerts.forEach(alert => {
                setTimeout(() => {
                    if (alert.parentNode) {
                        alert.remove();
                    }
                }, this.config.alertTimeout);
            });
        });
        
        // Form validation
        document.addEventListener('submit', (e) => {
            const form = e.target;
            if (form.hasAttribute('data-validate')) {
                if (!this.validateForm(form)) {
                    e.preventDefault();
                }
            }
        });
        
        // Prevent double form submission
        document.addEventListener('submit', (e) => {
            const submitBtn = e.target.querySelector('button[type="submit"]');
            if (submitBtn && !submitBtn.disabled) {
                setTimeout(() => {
                    submitBtn.disabled = true;
                    setTimeout(() => {
                        submitBtn.disabled = false;
                    }, 2000);
                }, 100);
            }
        });
    },
    
    // Setup default AJAX settings
    setupAjaxDefaults() {
        // Add CSRF token to all requests if available
        const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        if (csrfToken) {
            // Set default headers for fetch requests
            const originalFetch = window.fetch;
            window.fetch = function(...args) {
                if (args[1] && args[1].headers) {
                    args[1].headers['X-CSRF-Token'] = csrfToken;
                } else if (args[1]) {
                    args[1].headers = { ...args[1].headers, 'X-CSRF-Token': csrfToken };
                }
                return originalFetch.apply(this, args);
            };
        }
    },
    
    // Load current user data
    async loadUserData() {
        try {
            const response = await this.api.get('/auth/me');
            if (response.success) {
                this.user = response.user;
            }
        } catch (error) {
            console.warn('Could not load user data:', error);
        }
    },
    
    // API helper methods
    api: {
        async request(endpoint, options = {}) {
            const url = App.config.apiBaseUrl + endpoint;
            const defaultOptions = {
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    ...options.headers
                }
            };
            
            const response = await fetch(url, { ...defaultOptions, ...options });
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || 'Request failed');
            }
            
            return data;
        },
        
        get(endpoint, params = {}) {
            const url = new URL(App.config.apiBaseUrl + endpoint, window.location.origin);
            Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));
            return this.request(url.pathname + url.search);
        },
        
        post(endpoint, data = {}) {
            return this.request(endpoint, {
                method: 'POST',
                body: JSON.stringify(data)
            });
        },
        
        put(endpoint, data = {}) {
            return this.request(endpoint, {
                method: 'PUT',
                body: JSON.stringify(data)
            });
        },
        
        delete(endpoint) {
            return this.request(endpoint, {
                method: 'DELETE'
            });
        }
    },
    
    // Utility functions
    utils: {
        // Show alert message
        showAlert(message, type = 'info', duration = 5000) {
            const alertContainer = document.getElementById('alert-container') || document.body;
            const alertId = 'alert-' + Date.now();
            
            const alertHtml = `
                <div id="${alertId}" class="alert alert-${type} alert-floating alert-dismissible fade show" role="alert">
                    <i class="fas fa-${this.getAlertIcon(type)} me-2"></i>
                    ${message}
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;
            
            alertContainer.insertAdjacentHTML('afterbegin', alertHtml);
            
            // Auto dismiss
            setTimeout(() => {
                const alert = document.getElementById(alertId);
                if (alert) {
                    alert.remove();
                }
            }, duration);
        },
        
        getAlertIcon(type) {
            const icons = {
                success: 'check-circle',
                danger: 'exclamation-triangle',
                warning: 'exclamation-triangle',
                info: 'info-circle',
                primary: 'info-circle'
            };
            return icons[type] || 'info-circle';
        },
        
        // Format date
        formatDate(date, options = {}) {
            const defaultOptions = {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            };
            return new Intl.DateTimeFormat('en-IN', { ...defaultOptions, ...options }).format(new Date(date));
        },
        
        // Format time
        formatTime(date) {
            return new Intl.DateTimeFormat('en-IN', {
                hour: '2-digit',
                minute: '2-digit'
            }).format(new Date(date));
        },
        
        // Debounce function
        debounce(func, wait, immediate) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    timeout = null;
                    if (!immediate) func(...args);
                };
                const callNow = immediate && !timeout;
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
                if (callNow) func(...args);
            };
        },
        
        // Throttle function
        throttle(func, limit) {
            let inThrottle;
            return function() {
                const args = arguments;
                const context = this;
                if (!inThrottle) {
                    func.apply(context, args);
                    inThrottle = true;
                    setTimeout(() => inThrottle = false, limit);
                }
            };
        },
        
        // Generate random ID
        generateId() {
            return Math.random().toString(36).substr(2, 9);
        },
        
        // Copy to clipboard
        async copyToClipboard(text) {
            try {
                await navigator.clipboard.writeText(text);
                this.showAlert('Copied to clipboard!', 'success');
                return true;
            } catch (error) {
                console.error('Copy failed:', error);
                this.showAlert('Failed to copy to clipboard', 'danger');
                return false;
            }
        },
        
        // Download file
        downloadFile(data, filename, type = 'application/octet-stream') {
            const blob = new Blob([data], { type });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        }
    },
    
    // Form handling
    forms: {
        // Validate form
        validate(form) {
            let isValid = true;
            const inputs = form.querySelectorAll('input, select, textarea');
            
            inputs.forEach(input => {
                if (!this.validateField(input)) {
                    isValid = false;
                }
            });
            
            return isValid;
        },
        
        // Validate individual field
        validateField(field) {
            const value = field.value.trim();
            const type = field.type;
            const required = field.hasAttribute('required');
            
            // Remove existing error classes
            field.classList.remove('is-invalid');
            
            // Check required fields
            if (required && !value) {
                this.showFieldError(field, 'This field is required');
                return false;
            }
            
            // Type-specific validation
            if (value) {
                switch (type) {
                    case 'email':
                        if (!this.isValidEmail(value)) {
                            this.showFieldError(field, 'Please enter a valid email address');
                            return false;
                        }
                        break;
                    case 'url':
                        if (!this.isValidUrl(value)) {
                            this.showFieldError(field, 'Please enter a valid URL');
                            return false;
                        }
                        break;
                    case 'number':
                        const min = field.getAttribute('min');
                        const max = field.getAttribute('max');
                        const numValue = parseFloat(value);
                        
                        if (isNaN(numValue)) {
                            this.showFieldError(field, 'Please enter a valid number');
                            return false;
                        }
                        
                        if (min && numValue < parseFloat(min)) {
                            this.showFieldError(field, `Value must be at least ${min}`);
                            return false;
                        }
                        
                        if (max && numValue > parseFloat(max)) {
                            this.showFieldError(field, `Value must be at most ${max}`);
                            return false;
                        }
                        break;
                }
            }
            
            // Custom validation patterns
            const pattern = field.getAttribute('pattern');
            if (pattern && value && !new RegExp(pattern).test(value)) {
                const patternMessage = field.getAttribute('data-pattern-message') || 'Invalid format';
                this.showFieldError(field, patternMessage);
                return false;
            }
            
            // Clear any existing errors
            this.clearFieldError(field);
            return true;
        },
        
        // Show field error
        showFieldError(field, message) {
            field.classList.add('is-invalid');
            
            let feedback = field.parentNode.querySelector('.invalid-feedback');
            if (!feedback) {
                feedback = document.createElement('div');
                feedback.className = 'invalid-feedback';
                field.parentNode.appendChild(feedback);
            }
            feedback.textContent = message;
        },
        
        // Clear field error
        clearFieldError(field) {
            field.classList.remove('is-invalid');
            const feedback = field.parentNode.querySelector('.invalid-feedback');
            if (feedback) {
                feedback.textContent = '';
            }
        },
        
        // Email validation
        isValidEmail(email) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return emailRegex.test(email);
        },
        
        // URL validation
        isValidUrl(url) {
            try {
                new URL(url);
                return true;
            } catch {
                return false;
            }
        },
        
        // Serialize form to object
        serialize(form) {
            const formData = new FormData(form);
            const data = {};
            
            for (const [key, value] of formData.entries()) {
                if (data[key]) {
                    if (Array.isArray(data[key])) {
                        data[key].push(value);
                    } else {
                        data[key] = [data[key], value];
                    }
                } else {
                    data[key] = value;
                }
            }
            
            return data;
        }
    },
    
    // Modal handling
    modals: {
        // Show modal
        show(modalId) {
            const modal = document.getElementById(modalId);
            if (modal) {
                const bsModal = new bootstrap.Modal(modal);
                bsModal.show();
                return bsModal;
            }
        },
        
        // Hide modal
        hide(modalId) {
            const modal = document.getElementById(modalId);
            if (modal) {
                const bsModal = bootstrap.Modal.getInstance(modal);
                if (bsModal) {
                    bsModal.hide();
                }
            }
        },
        
        // Create dynamic modal
        create(options = {}) {
            const modalId = options.id || 'modal-' + App.utils.generateId();
            const modalHtml = `
                <div class="modal fade" id="${modalId}" tabindex="-1">
                    <div class="modal-dialog ${options.size || ''}">
                        <div class="modal-content">
                            ${options.header ? `
                                <div class="modal-header">
                                    <h5 class="modal-title">${options.title || ''}</h5>
                                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                                </div>
                            ` : ''}
                            <div class="modal-body">
                                ${options.body || ''}
                            </div>
                            ${options.footer ? `
                                <div class="modal-footer">
                                    ${options.footer}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
            
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            return this.show(modalId);
        }
    }
};

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

// Global error handler
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    if (App.utils) {
        App.utils.showAlert('An unexpected error occurred. Please try again.', 'danger');
    }
});

// Global unhandled promise rejection handler
window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    if (App.utils) {
        App.utils.showAlert('An unexpected error occurred. Please try again.', 'danger');
    }
});

// Export App for use in other scripts
window.App = App;