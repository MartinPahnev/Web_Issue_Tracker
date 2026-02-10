using IssueTracker.Data;
using IssueTracker.Models;
using MongoDB.Driver;
using MongoDB.Bson;
using IssueTracker.Entities;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;

namespace IssueTracker.Services
{
    public class TicketService : ITicketService
    {
        private readonly IMongoCollection<Ticket> _tickets;
        private readonly IMongoCollection<Project> _projects;
        private readonly IMongoCollection<User> _users;
        private readonly ILogger<TicketService> _logger;

        private static readonly Dictionary<string, string[]> AllowedStatusTransitions = new()
        {
            { "Open", new[] { "In Progress", "Closed", "Cancelled" } },
            { "In Progress", new[] { "Closed", "Cancelled" } },
            { "Closed", new[] { "Open" } },
            { "Cancelled", new[] { "Open" } }
        };

        private static readonly string[] ValidPriorities = { "Low", "Medium", "High" };

        public TicketService(DbContext dbContext, ILogger<TicketService> logger)
        {
            _tickets = dbContext.Tickets;
            _projects = dbContext.Projects;
            _users = dbContext.Users;
            _logger = logger;
        }

        public async Task<List<Ticket>> GetAllTasksAsync(string? status = null, string? priority = null, string? searchTerm = null, string? assigneeId = null, string? projectId = null)
        {
            try
            {
                _logger.LogInformation("Building filter for GetAllTasksAsync");
                var builder = Builders<Ticket>.Filter.Empty;

                if (!string.IsNullOrEmpty(status))
                {
                    _logger.LogInformation($"Adding status filter: {status}");
                    builder &= Builders<Ticket>.Filter.Eq(t => t.Status, status);
                }

                if (!string.IsNullOrEmpty(priority))
                {
                    _logger.LogInformation($"Adding priority filter: {priority}");
                    builder &= Builders<Ticket>.Filter.Eq(t => t.Priority, priority);
                }

                if (!string.IsNullOrEmpty(assigneeId))
                {
                    _logger.LogInformation($"Adding assignee filter: {assigneeId}");
                    builder &= Builders<Ticket>.Filter.Eq(t => t.Assignee, assigneeId);
                }

                if (!string.IsNullOrEmpty(projectId))
                {
                    _logger.LogInformation($"Adding project filter: {projectId}");
                    builder &= Builders<Ticket>.Filter.Eq(t => t.ProjectId, projectId);
                }

                if (!string.IsNullOrEmpty(searchTerm))
                {
                    _logger.LogInformation($"Adding search term filter: {searchTerm}");
                    var searchRegex = new BsonRegularExpression(new Regex(searchTerm, RegexOptions.IgnoreCase));
                    
                    // Create a filter for text search in title and description
                    var textFilter = Builders<Ticket>.Filter.Regex(t => t.Title, searchRegex) |
                                   Builders<Ticket>.Filter.Regex(t => t.Description, searchRegex);

                    // Get users that match the search term
                    var matchingUsers = await _users.Find(
                        Builders<User>.Filter.Regex(u => u.Username, searchRegex) |
                        Builders<User>.Filter.Regex(u => u.FullName, searchRegex)
                    ).Project(u => u.Id).ToListAsync();

                    _logger.LogInformation($"Found {matchingUsers.Count} matching users for search term: {searchTerm}");

                    // Create a filter for assignee search
                    var assigneeFilter = matchingUsers.Any() 
                        ? Builders<Ticket>.Filter.In(t => t.Assignee, matchingUsers)
                        : Builders<Ticket>.Filter.Empty;

                    // Create a filter for project search
                    var projectFilter = Builders<Ticket>.Filter.Regex(t => t.ProjectId, searchRegex);

                    // Create a filter for tags search
                    var tagsFilter = Builders<Ticket>.Filter.Regex("Meta.Tags", searchRegex);

                    // Combine all filters with OR operation
                    var searchFilter = textFilter | assigneeFilter | projectFilter | tagsFilter;
                    builder &= searchFilter;

                    _logger.LogInformation("Applied search filter with multiple criteria");
                }

                _logger.LogInformation("Executing MongoDB query");
                var tickets = await _tickets.Find(builder).ToListAsync();
                _logger.LogInformation($"Retrieved {tickets.Count} tickets from database");

                return tickets;
            }
            catch (MongoException ex)
            {
                _logger.LogError(ex, "MongoDB error occurred while retrieving tickets");
                throw new Exception("Failed to retrieve tickets from database", ex);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error occurred while retrieving tickets");
                throw;
            }
        }

        public async Task<Ticket> GetTaskByIdAsync(string id)
        {
            if (!ObjectId.TryParse(id, out _))
                throw new ArgumentException("Invalid ticket ID format");

            var ticket = await _tickets.Find(t => t.Id == id).FirstOrDefaultAsync();
            if (ticket == null)
                throw new KeyNotFoundException($"Ticket with ID {id} not found");

            return ticket;
        }

        public async Task<Ticket> CreateTaskAsync(Ticket newTicket)
        {
            await ValidateTicketData(newTicket);

            // Set default values and metadata
            newTicket.CreatedAt = DateTime.UtcNow;
            newTicket.UpdatedAt = DateTime.UtcNow;
            newTicket.Status = "Open";
            newTicket.Priority ??= "Medium";

            await _tickets.InsertOneAsync(newTicket);
            return newTicket;
        }

        public async Task<bool> UpdateTaskAsync(string id, Ticket updatedTicket)
        {
            var existingTicket = await GetTaskByIdAsync(id);
            if (existingTicket == null)
                throw new KeyNotFoundException($"Ticket with ID {id} not found");

            await ValidateTicketData(updatedTicket);
            await ValidateStatusTransition(existingTicket.Status, updatedTicket.Status);

            // Track changes for audit
            var changes = new List<string>();
            if (existingTicket.Title != updatedTicket.Title)
                changes.Add($"Title changed from '{existingTicket.Title}' to '{updatedTicket.Title}'");
            if (existingTicket.Status != updatedTicket.Status)
                changes.Add($"Status changed from '{existingTicket.Status}' to '{updatedTicket.Status}'");
            if (existingTicket.Priority != updatedTicket.Priority)
                changes.Add($"Priority changed from '{existingTicket.Priority}' to '{updatedTicket.Priority}'");
            if (existingTicket.Assignee != updatedTicket.Assignee)
                changes.Add($"Assignee changed from '{existingTicket.Assignee}' to '{updatedTicket.Assignee}'");

            // Handle metadata changes
            if (updatedTicket.Meta != null)
            {
                // Initialize Meta if it doesn't exist
                existingTicket.Meta ??= new TicketMeta();
                
                // Handle tags changes
                if (updatedTicket.Meta.Tags != null)
                {
                    var oldTags = existingTicket.Meta.Tags ?? new List<string>();
                    var newTags = updatedTicket.Meta.Tags;
                    
                    if (!oldTags.SequenceEqual(newTags))
                    {
                        changes.Add($"Tags updated from '[{string.Join(", ", oldTags)}]' to '[{string.Join(", ", newTags)}]'");
                        existingTicket.Meta.Tags = newTags;
                    }
                }

                // Handle attachments changes
                if (updatedTicket.Meta.Attachments != null)
                {
                    var oldAttachments = existingTicket.Meta.Attachments ?? new List<string>();
                    var newAttachments = updatedTicket.Meta.Attachments;
                    
                    if (!oldAttachments.SequenceEqual(newAttachments))
                    {
                        changes.Add($"Attachments updated from '[{string.Join(", ", oldAttachments)}]' to '[{string.Join(", ", newAttachments)}]'");
                        existingTicket.Meta.Attachments = newAttachments;
                    }
                }
            }

            updatedTicket.UpdatedAt = DateTime.UtcNow;

            // If comments are not provided in the update, preserve existing comments
            if (updatedTicket.Comments == null || !updatedTicket.Comments.Any())
            {
                updatedTicket.Comments = existingTicket.Comments;
            }
            else
            {
                // Ensure each comment has an Id
                foreach (var comment in updatedTicket.Comments)
                {
                    if (string.IsNullOrEmpty(comment.Id))
                    {
                        comment.Id = ObjectId.GenerateNewId().ToString();
                    }
                }
            }

            // Preserve metadata if not explicitly updated
            if (updatedTicket.Meta == null)
            {
                updatedTicket.Meta = existingTicket.Meta;
            }

            // Add audit comment if there are changes
            if (changes.Any())
            {
                var comment = new TicketComment
                {
                    Id = ObjectId.GenerateNewId().ToString(),
                    Author = updatedTicket.UpdatedBy ?? updatedTicket.CreatedBy,
                    Text = string.Join("\n", changes),
                    CreatedAt = DateTime.UtcNow,
                    Type = "system"
                };
                updatedTicket.AddComment(comment);
            }
            
            var result = await _tickets.ReplaceOneAsync(t => t.Id == id, updatedTicket);
            return result.IsAcknowledged && result.ModifiedCount > 0;
        }

        public async Task<bool> DeleteTaskAsync(string id)
        {
            if (!ObjectId.TryParse(id, out _))
                throw new ArgumentException("Invalid ticket ID format");

            // Check if ticket exists
            var ticket = await GetTaskByIdAsync(id);
            if (ticket == null)
                throw new KeyNotFoundException($"Ticket with ID {id} not found");

            var result = await _tickets.DeleteOneAsync(t => t.Id == id);
            return result.IsAcknowledged && result.DeletedCount > 0;
        }

        public async Task<List<Ticket>> GetByProjectIdAsync(string projectId)
        {
            if (!ObjectId.TryParse(projectId, out _))
                throw new ArgumentException("Invalid project ID format");

            if (!await _projects.Find(p => p.Id == projectId).AnyAsync())
                throw new KeyNotFoundException($"Project with ID {projectId} not found");

            return await _tickets.Find(t => t.ProjectId == projectId).ToListAsync();
        }

        public async Task<List<Ticket>> GetByAssigneeIdAsync(string assigneeId)
        {
            if (!ObjectId.TryParse(assigneeId, out _))
                throw new ArgumentException("Invalid user ID format");

            if (!await _users.Find(u => u.Id == assigneeId).AnyAsync())
                throw new KeyNotFoundException($"User with ID {assigneeId} not found");

            return await _tickets.Find(t => t.Assignee == assigneeId).ToListAsync();
        }

        private async Task ValidateTicketData(Ticket ticket)
        {
            if (string.IsNullOrWhiteSpace(ticket.Title))
                throw new ArgumentException("Ticket title is required");

            if (string.IsNullOrWhiteSpace(ticket.Description))
                throw new ArgumentException("Ticket description is required");

            if (!string.IsNullOrEmpty(ticket.Priority) && !ValidPriorities.Contains(ticket.Priority))
                throw new ArgumentException($"Invalid priority value. Valid values are: {string.Join(", ", ValidPriorities)}");

            // Validate Project
            if (!await _projects.Find(p => p.Id == ticket.ProjectId).AnyAsync())
                throw new KeyNotFoundException($"Project with ID {ticket.ProjectId} not found");

            // Validate Assignee if specified
            if (!string.IsNullOrEmpty(ticket.Assignee) && !await _users.Find(u => u.Id == ticket.Assignee).AnyAsync())
                throw new KeyNotFoundException($"User with ID {ticket.Assignee} not found");

            // Validate due date
            if (ticket.DueDate.HasValue && ticket.DueDate.Value < DateTime.UtcNow.Date)
                throw new ArgumentException("Due date cannot be in the past");
        }

        private Task ValidateStatusTransition(string currentStatus, string newStatus)
        {
            if (currentStatus == newStatus)
                return Task.CompletedTask;

            if (!AllowedStatusTransitions.ContainsKey(currentStatus))
                throw new ArgumentException($"Invalid current status: {currentStatus}");

            if (!AllowedStatusTransitions[currentStatus].Contains(newStatus))
                throw new InvalidOperationException(
                    $"Invalid status transition from '{currentStatus}' to '{newStatus}'. " +
                    $"Allowed transitions are: {string.Join(", ", AllowedStatusTransitions[currentStatus])}");

            return Task.CompletedTask;
        }
    }
}
