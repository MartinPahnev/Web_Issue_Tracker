const API_BASE_URL = 'https://localhost:5149/api';

export const API_ENDPOINTS = {
    // Auth
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    
    // Projects
    PROJECTS: '/projects',
    PROJECT_BY_ID: (id) => `/projects/${id}`,
    PROJECT_MEMBERS: (id) => `/projects/${id}/members`,
    
    // Tickets
    TICKETS: '/tickets',
    TICKET_BY_ID: (id) => `/tickets/${id}`,
    TICKET_COMMENTS: (id) => `/tasks/${id}/comments`,
    TICKET_META: (id) => `/tickets/${id}/meta`,
    TICKETS_BY_PROJECT: (id) => `/views/by-project/${id}`,
    
    // Users
    USERS: '/users',
    USER_BY_ID: (id) => `/users/${id}`,
    USER_BY_USERNAME: (username) => `/users/by-name/${encodeURIComponent(username)}`,
    USER_CHANGE_PASSWORD: (id) => `/users/${id}/change-password`,
    USER_SEARCH: '/users/search',
    
    // Workflow
    WORKFLOWS: '/workflows'
};

export const createApiClient = (token = null) => {
    const headers = {
        'Content-Type': 'application/json'
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    } else {
        // Try to get token from localStorage if not provided
        const storedToken = localStorage.getItem('token');
        if (storedToken) {
            headers['Authorization'] = `Bearer ${storedToken}`;
        }
    }

    const handleResponse = async (response) => {
        let data;
        const contentType = response.headers.get('content-type');
        
        try {
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                const text = await response.text();
                data = { message: text };
            }
            
            if (!response.ok) {
                let errorMessage = data.message || 'An unexpected error occurred';
                
                // Handle validation errors
                if (data.errors) {
                    const errorMessages = Object.values(data.errors)
                        .flat()
                        .filter(Boolean)
                        .join(', ');
                    if (errorMessages) {
                        errorMessage = errorMessages;
                    }
                }
                
                const error = new Error(errorMessage);
                error.status = response.status;
                error.response = { data };
                throw error;
            }
            
            // Add a small delay to ensure the backend has processed the request
            await new Promise(resolve => setTimeout(resolve, 100));
            
            return data;
        } catch (error) {
            throw error;
        }
    };

    return {
        get: async (endpoint) => {
            try {
                const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                    method: 'GET',
                    headers
                });
                return handleResponse(response);
            } catch (error) {
                throw error;
            }
        },

        post: async (endpoint, data) => {
            try {
                const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(data)
                });
                return handleResponse(response);
            } catch (error) {
                throw error;
            }
        },

        put: async (endpoint, data) => {
            try {
                const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                    method: 'PUT',
                    headers,
                    body: JSON.stringify(data)
                });
                return handleResponse(response);
            } catch (error) {
                throw error;
            }
        },

        delete: async (endpoint) => {
            try {
                const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                    method: 'DELETE',
                    headers
                });
                return handleResponse(response);
            } catch (error) {
                throw error;
            }
        }
    };
};