using Microsoft.AspNetCore.Mvc;
using IssueTracker.Models;
using IssueTracker.Services;
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using System.Text.Json.Serialization;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.Extensions.Logging;

namespace IssueTracker.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class TicketsController : ControllerBase
    {
        private readonly ITicketService _taskService;
        private readonly ILogger<TicketsController> _logger;

        public TicketsController(ITicketService taskService, ILogger<TicketsController> logger)
        {
            _taskService = taskService;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? status = null, [FromQuery] string? priority = null, [FromQuery] string? searchTerm = null, [FromQuery] string? assigneeId = null, [FromQuery] string? projectId = null)
        {
            try
            {
                _logger.LogInformation($"Getting tickets with filters - Status: {status}, Priority: {priority}, SearchTerm: {searchTerm}, AssigneeId: {assigneeId}, ProjectId: {projectId}");
                
                var tasks = await _taskService.GetAllTasksAsync(status, priority, searchTerm, assigneeId, projectId);
                
                _logger.LogInformation($"Successfully retrieved {tasks.Count} tickets");
                foreach (var ticket in tasks)
                {
                    _logger.LogInformation($"Ticket: {ticket.Title}, Assignee: {ticket.Assignee}, Project: {ticket.ProjectId}");
                }
                
                return Ok(tasks);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while retrieving tickets");
                return StatusCode(500, new { message = "An error occurred while retrieving tickets", error = ex.Message });
            }
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(string id)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid ticket ID" });

                var task = await _taskService.GetTaskByIdAsync(id);
                if (task == null)
                    return NotFound(new { message = $"Ticket with ID {id} not found" });

                return Ok(task);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving the ticket", error = ex.Message });
            }
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateTicketRequest request)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(ModelState);

                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (string.IsNullOrEmpty(userId))
                    return Unauthorized(new { message = "User not authenticated" });

                var newTicket = new Ticket
                {
                    Title = request.Title,
                    Description = request.Description,
                    Priority = request.Priority,
                    Assignee = request.AssigneeId,
                    ProjectId = request.ProjectId,
                    CreatedBy = userId,
                    DueDate = request.DueDate,
                    Meta = request.Meta ?? new TicketMeta()
                };

                var created = await _taskService.CreateTaskAsync(newTicket);
                return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while creating the ticket", error = ex.Message });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(string id, [FromBody] UpdateTicketRequest request)
        {
            try
            {
                // Log the incoming request data
                Console.WriteLine($"Received update request for ticket {id}");
                Console.WriteLine($"Request data: Id={request?.Id}, Title={request?.Title}, Status={request?.Status}");
                Console.WriteLine($"ModelState.IsValid: {ModelState.IsValid}");
                foreach (var error in ModelState.Values.SelectMany(v => v.Errors))
                {
                    Console.WriteLine($"Validation error: {error.ErrorMessage}");
                }

                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid ticket ID" });

                if (!ModelState.IsValid)
                    return BadRequest(new { errors = ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage) });

                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (string.IsNullOrEmpty(userId))
                    return Unauthorized(new { message = "User not authenticated" });

                var existingTicket = await _taskService.GetTaskByIdAsync(id);
                if (existingTicket == null)
                    return NotFound(new { message = $"Ticket with ID {id} not found" });

                // Ensure the Id in the request matches the URL id
                if (request.Id != id)
                {
                    return BadRequest(new { message = "Id in request body does not match URL id" });
                }

                // Preserve the Id field
                existingTicket.Id = id;
                existingTicket.Title = request.Title;
                existingTicket.Description = request.Description;
                existingTicket.Status = request.Status;
                existingTicket.Priority = request.Priority;
                existingTicket.Assignee = request.AssigneeId;
                existingTicket.DueDate = request.DueDate;
                existingTicket.UpdatedBy = userId;
                
                // Update comments if provided in the request
                if (request.Comments != null)
                {
                    existingTicket.Comments = request.Comments;
                }

                // Update Meta if provided in the request
                if (request.Meta != null)
                {
                    existingTicket.Meta = request.Meta;
                }

                var success = await _taskService.UpdateTaskAsync(id, existingTicket);
                return success ? NoContent() : BadRequest(new { message = "Failed to update ticket" });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while updating the ticket", error = ex.Message });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid ticket ID" });

                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (string.IsNullOrEmpty(userId))
                    return Unauthorized(new { message = "User not authenticated" });

                var success = await _taskService.DeleteTaskAsync(id);
                return success ? NoContent() : NotFound(new { message = $"Ticket with ID {id} not found" });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while deleting the ticket", error = ex.Message });
            }
        }
    }

    public class CreateTicketRequest
    {
        [Required(ErrorMessage = "Title is required")]
        [StringLength(100, MinimumLength = 3, ErrorMessage = "Title must be between 3 and 100 characters")]
        public string Title { get; set; }

        [Required(ErrorMessage = "Description is required")]
        [StringLength(2000, ErrorMessage = "Description cannot exceed 2000 characters")]
        public string Description { get; set; }

        public string Priority { get; set; } = "Medium";

        [Required(ErrorMessage = "Assignee ID is required")]
        public string AssigneeId { get; set; }

        [Required(ErrorMessage = "Project ID is required")]
        public string ProjectId { get; set; }

        [Required(ErrorMessage = "Created By ID is required")]
        public string CreatedById { get; set; }

        public DateTime? DueDate { get; set; }

        public TicketMeta Meta { get; set; } = new TicketMeta();
    }

    public class UpdateTicketRequest
    {
        [Required(ErrorMessage = "Id is required")]
        public string Id { get; set; }

        [StringLength(100, MinimumLength = 3, ErrorMessage = "Title must be between 3 and 100 characters")]
        public string Title { get; set; }

        [StringLength(2000, ErrorMessage = "Description cannot exceed 2000 characters")]
        public string Description { get; set; }

        [RegularExpression("^(Open|In Progress|Closed|Cancelled)$", ErrorMessage = "Invalid status value")]
        public string Status { get; set; }

        [RegularExpression("^(Low|Medium|High)$", ErrorMessage = "Invalid priority value")]
        public string Priority { get; set; }

        public string AssigneeId { get; set; }

        public DateTime? DueDate { get; set; }

        public List<TicketComment> Comments { get; set; }

        public TicketMeta Meta { get; set; }
    }
}
