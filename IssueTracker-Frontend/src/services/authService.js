import { createApiClient, API_ENDPOINTS } from '../config/api';

class AuthService {
    constructor() {
        this.api = createApiClient();
    }

    async login(username, password) {
        try {
            const response = await this.api.post(API_ENDPOINTS.LOGIN, {
                username,
                password
            });
            
            if (response && response.token) {
                // Store the token and user data
                localStorage.setItem('token', response.token);
                localStorage.setItem('user', JSON.stringify({
                    id: response.id,
                    username: response.username,
                    email: response.email,
                    fullName: response.fullName,
                    role: response.role
                }));
                
                // Update API client with new token
                this.api = createApiClient(response.token);
            }
            
            return response;
        } catch (error) {
            throw error;
        }
    }

    async register(userData) {
        try {
            const response = await this.api.post(API_ENDPOINTS.REGISTER, {
                ...userData,
                role: userData.role || 'developer' // Set default role if not provided
            });
            
            if (response && response.token) {
                // Store the token and user data
                localStorage.setItem('token', response.token);
                localStorage.setItem('user', JSON.stringify({
                    id: response.id,
                    username: response.username,
                    email: response.email,
                    fullName: response.fullName,
                    role: response.role
                }));
                
                // Update API client with new token
                this.api = createApiClient(response.token);
            }
            
            return response;
        } catch (error) {
            throw error;
        }
    }

    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.api = createApiClient();
    }

    getCurrentUser() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    }

    getToken() {
        return localStorage.getItem('token');
    }

    isAuthenticated() {
        const token = this.getToken();
        return !!token;
    }

    updateAuthHeader() {
        const token = this.getToken();
        if (token) {
            this.api = createApiClient(token);
        }
    }
}

export const authService = new AuthService(); 