import { createApiClient, API_ENDPOINTS } from '../config/api';

class UserService {
    constructor() {
        const token = localStorage.getItem('token');
        this.api = createApiClient(token);
    }

    setToken(token) {
        this.api = createApiClient(token);
    }

    async getCurrentUser() {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token); // Ensure token is set in api client
        return this.api.get(API_ENDPOINTS.USERS + '/me');
    }

    async updateCurrentUser(userData) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token); // Ensure token is set in api client
        const response = await this.api.put(API_ENDPOINTS.USERS + '/me', userData);
        
        // Update the stored user data in localStorage
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const currentUser = JSON.parse(storedUser);
            const updatedUser = {
                ...currentUser,
                ...response.data,
                id: currentUser.id // Ensure ID doesn't change
            };
            localStorage.setItem('user', JSON.stringify(updatedUser));
        }
        
        return response.data;
    }

    async changePassword(currentPassword, newPassword) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token); // Ensure token is set in api client
        return this.api.post(API_ENDPOINTS.USERS + '/change-password', {
            currentPassword,
            newPassword
        });
    }

    async getAllUsers() {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.get(API_ENDPOINTS.USERS);
    }

    async getUserById(id) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.get(API_ENDPOINTS.USER_BY_ID(id));
    }

    async getUserByUsername(usernameOrId) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        
        
        try {
            // First try to get user by ID if the input looks like a MongoDB ObjectId
            if (/^[0-9a-fA-F]{24}$/.test(usernameOrId)) {
                const response = await this.api.get(API_ENDPOINTS.USER_BY_ID(usernameOrId));
                if (response) {
                    return {
                        id: response.id || response._id,
                        username: response.username,
                        fullName: response.fullName
                    };
                }
            }
            
            // If not found by ID or input is not an ObjectId, try by username
            const response = await this.api.get(API_ENDPOINTS.USER_BY_USERNAME(usernameOrId));
            
            // Ensure we have a valid user ID
            if (!response || (!response.id && !response._id)) {
                throw new Error('Invalid user response: No user ID found');
            }
            
            // Return the user data with a consistent id field
            const userId = response.id || response._id;
            
            return {
                id: userId,
                username: response.username,
                fullName: response.fullName
            };
        } catch (error) {
            console.error('Error looking up user:', error);
            throw new Error('User not found. Please enter a valid username or ID.');
        }
    }

    async updateUser(id, userData) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.put(API_ENDPOINTS.USER_BY_ID(id), userData);
    }

    async deleteUser(id) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.delete(API_ENDPOINTS.USER_BY_ID(id));
    }

    logout() {
        localStorage.removeItem('token');
        this.setToken(null);
    }

    getToken() {
        return localStorage.getItem('token');
    }

    isAuthenticated() {
        const token = this.getToken();
        return !!token;
    }

    async login(credentials) {
        const response = await this.api.post(API_ENDPOINTS.AUTH + '/login', credentials);
        return response.data;
    }

    async register(userData) {
        const response = await this.api.post(API_ENDPOINTS.AUTH + '/register', userData);
        return response.data;
    }

    async updateProfile(userId, profileData) {
        const response = await this.api.put(API_ENDPOINTS.USER_BY_ID(userId), profileData);
        
        // Update the stored user data in localStorage
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            if (userData.id === userId) {
                const updatedUser = {
                    ...userData,
                    ...response.data,
                    id: userId // Ensure ID doesn't change
                };
                localStorage.setItem('user', JSON.stringify(updatedUser));
            }
        }
        
        return response.data;
    }

    async getUserByUsernameOrId(usernameOrId) {
        try {
            // Check if input looks like an ObjectId (24 character hex string)
            if (/^[0-9a-fA-F]{24}$/.test(usernameOrId)) {
                const response = await this.api.get(API_ENDPOINTS.USER_BY_ID(usernameOrId));
                if (response) {
                    return response;
                }
            }

            // If not found by ID or not an ID, try username
            const response = await this.api.get(API_ENDPOINTS.USER_BY_USERNAME(usernameOrId));
            if (response) {
                return response;
            }

            throw new Error('User not found');
        } catch (error) {
            throw error;
        }
    }

    async searchUsers(searchTerm) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        const response = await this.api.get(`${API_ENDPOINTS.USER_SEARCH}?term=${encodeURIComponent(searchTerm)}`);
        return response;
    }
}

export const userService = new UserService(); 