import React, { useState } from 'react';
import { authService } from '../services/authService';
import './Register.css';

const Register = ({ onRegister, onLoginClick }) => {
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        fullName: '',
        password: '',
        confirmPassword: '',
        role: 'developer' // Default role
    });

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [validationErrors, setValidationErrors] = useState({});

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
        // Clear errors when user types
        setError('');
        setValidationErrors(prev => ({
            ...prev,
            [name]: ''
        }));
    };

    const validateForm = () => {
        const errors = {};
        
        if (!formData.username || formData.username.length < 3) {
            errors.username = 'Username must be at least 3 characters long';
        }
        
        if (!formData.email || !/\S+@\S+\.\S+/.test(formData.email)) {
            errors.email = 'Please enter a valid email address';
        }
        
        if (!formData.fullName || formData.fullName.length < 2) {
            errors.fullName = 'Full name must be at least 2 characters long';
        }
        
        if (!formData.password || formData.password.length < 6) {
            errors.password = 'Password must be at least 6 characters long';
        }
        
        if (formData.password !== formData.confirmPassword) {
            errors.confirmPassword = 'Passwords do not match';
        }

        return errors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validate form
        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            return;
        }

        try {
            setIsLoading(true);
            setError('');
            setValidationErrors({});
            
            

            // Remove confirmPassword before sending
            const { confirmPassword, ...registrationData } = formData;
            const response = await authService.register(registrationData);
            

            if (response && response.token) {
                onRegister({
                    id: response.id,
                    username: response.username,
                    email: response.email,
                    fullName: response.fullName,
                    role: response.role
                });
            } else {
                setError('Invalid response from server');
            }
        } catch (error) {
            console.error('Registration error:', error);
            if (error.response?.data?.errors) {
                // Handle validation errors from server
                setValidationErrors(error.response.data.errors);
            } else {
                setError(error.message || 'Failed to register');
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="register-container">
            <div className="register-card">
                <h2>Create Account</h2>
                <p className="subtitle">Join us to start managing your tickets</p>

                {error && <div className="error-message">{error}</div>}

                <form className="register-form" onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="username">Username</label>
                        <input
                            type="text"
                            id="username"
                            name="username"
                            value={formData.username}
                            onChange={handleInputChange}
                            className={validationErrors.username ? 'error' : ''}
                            disabled={isLoading}
                            required
                        />
                        {validationErrors.username && (
                            <span className="error-text">{validationErrors.username}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={formData.email}
                            onChange={handleInputChange}
                            className={validationErrors.email ? 'error' : ''}
                            disabled={isLoading}
                            required
                        />
                        {validationErrors.email && (
                            <span className="error-text">{validationErrors.email}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label htmlFor="fullName">Full Name</label>
                        <input
                            type="text"
                            id="fullName"
                            name="fullName"
                            value={formData.fullName}
                            onChange={handleInputChange}
                            className={validationErrors.fullName ? 'error' : ''}
                            disabled={isLoading}
                            required
                        />
                        {validationErrors.fullName && (
                            <span className="error-text">{validationErrors.fullName}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={formData.password}
                            onChange={handleInputChange}
                            className={validationErrors.password ? 'error' : ''}
                            disabled={isLoading}
                            required
                        />
                        {validationErrors.password && (
                            <span className="error-text">{validationErrors.password}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label htmlFor="confirmPassword">Confirm Password</label>
                        <input
                            type="password"
                            id="confirmPassword"
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleInputChange}
                            className={validationErrors.confirmPassword ? 'error' : ''}
                            disabled={isLoading}
                            required
                        />
                        {validationErrors.confirmPassword && (
                            <span className="error-text">{validationErrors.confirmPassword}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label htmlFor="role">Role</label>
                        <select
                            id="role"
                            name="role"
                            value={formData.role}
                            onChange={handleInputChange}
                            disabled={isLoading}
                            required
                        >
                            <option value="developer">Developer</option>
                            <option value="manager">Manager</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>

                    <button 
                        type="submit" 
                        className="register-button"
                        disabled={isLoading}
                    >
                        {isLoading ? 'Creating Account...' : 'Create Account'}
                    </button>

                    <button 
                        type="button" 
                        className="small-button"
                        onClick={onLoginClick}
                    >
                        Back to Login
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Register;
