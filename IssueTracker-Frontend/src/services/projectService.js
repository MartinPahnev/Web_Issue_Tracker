import { createApiClient, API_ENDPOINTS } from '../config/api';

class ProjectService {
    constructor() {
        const token = localStorage.getItem('token');
        this.api = createApiClient(token);
    }

    setToken(token) {
        this.api = createApiClient(token);
    }

    async getAllProjects() {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }
            this.setToken(token);
            const data = await this.api.get(API_ENDPOINTS.PROJECTS);
            return data;
        } catch (error) {
            throw error;
        }
    }

    async getProjectById(id) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.get(API_ENDPOINTS.PROJECT_BY_ID(id));
    }

    async createProject(projectData) {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }
            this.setToken(token);

            // Get user ID from localStorage if not provided
            if (!projectData.createdById) {
                const userData = JSON.parse(localStorage.getItem('user'));
                if (userData && userData.id) {
                    projectData.createdById = userData.id;
                } else {
                    throw new Error('No user ID found');
                }
            }

            const requestData = {
                ...projectData,
                createdById: projectData.createdById
            };

            const response = await this.api.post(API_ENDPOINTS.PROJECTS, requestData);
            return response;
        } catch (error) {
            throw error;
        }
    }

    async updateProject(id, projectData) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.put(API_ENDPOINTS.PROJECT_BY_ID(id), {
            name: projectData.name,
            description: projectData.description,
            memberIds: projectData.memberIds,
            startDate: projectData.startDate,
            endDate: projectData.endDate || null
        });
    }

    async deleteProject(id) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.delete(API_ENDPOINTS.PROJECT_BY_ID(id));
    }

    async addProjectMembers(id, memberIds) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.post(API_ENDPOINTS.PROJECT_MEMBERS(id), { memberIds });
    }

    async removeProjectMembers(id, memberIds) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.delete(API_ENDPOINTS.PROJECT_MEMBERS(id), { memberIds });
    }

    async getProjectsByStatus(status) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.get(`${API_ENDPOINTS.PROJECTS}?status=${status}`);
    }
}

export const projectService = new ProjectService(); 