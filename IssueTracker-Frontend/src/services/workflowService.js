import { createApiClient, API_ENDPOINTS } from '../config/api';

class WorkflowService {
    constructor() {
        this.api = createApiClient();
    }

    setToken(token) {
        this.api = createApiClient(token);
    }

    async getWorkflowConfig() {
        return this.api.get(API_ENDPOINTS.WORKFLOWS);
    }

    async updateWorkflowConfig(config) {
        return this.api.put(API_ENDPOINTS.WORKFLOWS, config);
    }

    async resetWorkflowConfig() {
        return this.api.post(API_ENDPOINTS.WORKFLOWS + '/reset');
    }

    async getAllowedTransitions(currentStatus) {
        return this.api.get(`${API_ENDPOINTS.WORKFLOWS}/transitions/${currentStatus}`);
    }

    async validateTransition(currentStatus, newStatus) {
        return this.api.post(`${API_ENDPOINTS.WORKFLOWS}/validate-transition`, {
            currentStatus,
            newStatus
        });
    }

    async getAllStatuses() {
        return this.api.get(`${API_ENDPOINTS.WORKFLOWS}/statuses`);
    }

    async getStatusDetails(status) {
        return this.api.get(`${API_ENDPOINTS.WORKFLOWS}/status/${status}`);
    }
}

export const workflowService = new WorkflowService(); 