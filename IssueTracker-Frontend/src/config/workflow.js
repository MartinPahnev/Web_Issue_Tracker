import { workflowService } from '../services/workflowService';

// Default workflow configuration
const defaultWorkflow = {
    'Open': {
        name: 'Open',
        allowedTransitions: ['In Progress', 'Closed', 'Cancelled'],
        description: 'Ticket has been created but work has not started'
    },
    'In Progress': {
        name: 'In Progress',
        allowedTransitions: ['Closed', 'Cancelled'],
        description: 'Work is currently being done on the ticket'
    },
    'Closed': {
        name: 'Closed',
        allowedTransitions: ['Open'],
        description: 'Ticket has been completed and verified'
    },
    'Cancelled': {
        name: 'Cancelled',
        allowedTransitions: ['Open'],
        description: 'Ticket has been cancelled or is no longer relevant'
    }
};

// Get the current workflow configuration from the backend
export const getWorkflowConfig = async () => {
    return workflowService.getWorkflowConfig();
};

// Save workflow configuration to the backend
export const saveWorkflowConfig = async (workflow) => {
    return workflowService.updateWorkflowConfig(workflow);
};

// Reset workflow to default configuration
export const resetWorkflow = async () => {
    return workflowService.resetWorkflowConfig();
};

// Get allowed status transitions for a given status
export const getAllowedTransitions = (currentStatus) => {
    const workflow = defaultWorkflow;
    return workflow[currentStatus]?.allowedTransitions || [];
};

// Check if a status transition is allowed
export const isTransitionAllowed = (currentStatus, newStatus) => {
    if (currentStatus === newStatus) return true;
    const workflow = defaultWorkflow;
    const allowedTransitions = workflow[currentStatus]?.allowedTransitions || [];
    return allowedTransitions.includes(newStatus);
};

// Get all available statuses
export const getAllStatuses = async () => {
    return workflowService.getAllStatuses();
};

// Get status details (name and description)
export const getStatusDetails = async (status) => {
    return workflowService.getStatusDetails(status);
};

// Get status display name
export const getStatusDisplayName = (status) => {
    const workflow = defaultWorkflow;
    return workflow[status]?.name || status;
};

// Get status description
export const getStatusDescription = (status) => {
    const workflow = defaultWorkflow;
    return workflow[status]?.description || '';
};

// Update workflow configuration
export const updateWorkflowConfig = (updates) => {
    const currentWorkflow = defaultWorkflow;
    const updatedWorkflow = { ...currentWorkflow, ...updates };
    saveWorkflowConfig(updatedWorkflow);
    return updatedWorkflow;
}; 