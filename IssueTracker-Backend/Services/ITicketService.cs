using IssueTracker.Models;
namespace IssueTracker.Services
{
    public interface ITicketService
    {
        Task<List<Ticket>> GetAllTasksAsync(string? status = null, string? priority = null, string? searchTerm = null, string? assigneeId = null, string? projectId = null);
        Task<Ticket> GetTaskByIdAsync(string id);
        Task<Ticket> CreateTaskAsync(Ticket ticket);
        Task<bool> UpdateTaskAsync(string id, Ticket ticket);
        Task<bool> DeleteTaskAsync(string id);
        Task<List<Ticket>> GetByProjectIdAsync(string projectId);
        Task<List<Ticket>> GetByAssigneeIdAsync(string assigneeId);
    }
}
