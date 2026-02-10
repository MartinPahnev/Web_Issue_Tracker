using Microsoft.AspNetCore.Mvc;
using IssueTracker.Models;
using IssueTracker.Services;
using IssueTracker.Entities;
using System.ComponentModel.DataAnnotations;

namespace IssueTracker.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ProjectsController : ControllerBase
    {
        private readonly IProjectService _projectService;
        private readonly IUserService _userService;

        public ProjectsController(IProjectService projectService, IUserService userService)
        {
            _projectService = projectService;
            _userService = userService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string status = null)
        {
            try
            {
                var projects = await _projectService.GetAllAsync();
                
                if (!string.IsNullOrEmpty(status))
                {
                    projects = projects.Where(p => p.Status.Equals(status, StringComparison.OrdinalIgnoreCase)).ToList();
                }

                return Ok(projects);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving projects", error = ex.Message });
            }
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(string id)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid project ID" });

                var project = await _projectService.GetByIdAsync(id);
                if (project == null)
                    return NotFound(new { message = $"Project with ID {id} not found" });

                return Ok(project);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving the project", error = ex.Message });
            }
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateProjectRequest request)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(ModelState);

                // Validate dates
                if (request.EndDate.HasValue && request.StartDate >= request.EndDate.Value)
                {
                    return BadRequest(new { message = "End date must be after start date" });
                }

                // Validate that creator exists
                var creator = await _userService.GetByIdAsync(request.CreatedById);
                if (creator == null)
                    return BadRequest(new { message = $"User with ID {request.CreatedById} not found" });

                // Validate all members exist
                foreach (var memberId in request.MemberIds)
                {
                    var member = await _userService.GetByIdAsync(memberId);
                    if (member == null)
                        return BadRequest(new { message = $"User with ID {memberId} not found" });
                }

                var project = new Project
                {
                    Name = request.Name,
                    Description = request.Description,
                    CreatedBy = request.CreatedById,
                    Members = request.MemberIds,
                    StartDate = request.StartDate,
                    EndDate = request.EndDate
                };

                await _projectService.CreateAsync(project);
                return CreatedAtAction(nameof(GetById), new { id = project.Id }, project);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while creating the project", error = ex.Message });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(string id, [FromBody] UpdateProjectRequest request)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid project ID" });

                if (!ModelState.IsValid)
                    return BadRequest(ModelState);

                var existingProject = await _projectService.GetByIdAsync(id);
                if (existingProject == null)
                    return NotFound(new { message = $"Project with ID {id} not found" });

                // Validate dates if both are provided
                DateTime startDate = request.StartDate ?? existingProject.StartDate;
                DateTime? endDate = request.EndDate ?? existingProject.EndDate;

                if (endDate.HasValue && startDate >= endDate.Value)
                {
                    return BadRequest(new { message = "End date must be after start date" });
                }

                // Validate members if provided
                if (request.MemberIds != null)
                {
                    foreach (var memberId in request.MemberIds)
                    {
                        var member = await _userService.GetByIdAsync(memberId);
                        if (member == null)
                            return BadRequest(new { message = $"User with ID {memberId} not found" });
                    }
                    existingProject.Members = request.MemberIds;
                }

                // Update only provided fields
                if (!string.IsNullOrEmpty(request.Name))
                    existingProject.Name = request.Name;
                if (!string.IsNullOrEmpty(request.Description))
                    existingProject.Description = request.Description;
                if (request.StartDate.HasValue)
                    existingProject.StartDate = request.StartDate.Value;
                if (request.EndDate.HasValue)
                    existingProject.EndDate = request.EndDate;

                var success = await _projectService.UpdateAsync(id, existingProject);
                return NoContent();
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while updating the project", error = ex.Message });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid project ID" });

                var success = await _projectService.DeleteAsync(id);
                if (!success)
                    return NotFound(new { message = $"Project with ID {id} not found" });

                return NoContent();
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while deleting the project", error = ex.Message });
            }
        }

        [HttpPost("{id}/members")]
        public async Task<IActionResult> AddMembers(string id, [FromBody] AddMembersRequest request)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid project ID" });

                var project = await _projectService.GetByIdAsync(id);
                if (project == null)
                    return NotFound(new { message = $"Project with ID {id} not found" });

                // Validate all new members exist
                foreach (var memberId in request.MemberIds)
                {
                    var member = await _userService.GetByIdAsync(memberId);
                    if (member == null)
                        return BadRequest(new { message = $"User with ID {memberId} not found" });
                }

                // Add new members (avoid duplicates)
                var updatedMembers = project.Members.Union(request.MemberIds).ToList();
                project.Members = updatedMembers;

                await _projectService.UpdateAsync(id, project);
                return NoContent();
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while adding members", error = ex.Message });
            }
        }

        [HttpDelete("{id}/members")]
        public async Task<IActionResult> RemoveMembers(string id, [FromBody] RemoveMembersRequest request)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                    return BadRequest(new { message = "Invalid project ID" });

                var project = await _projectService.GetByIdAsync(id);
                if (project == null)
                    return NotFound(new { message = $"Project with ID {id} not found" });

                // Remove specified members
                project.Members = project.Members.Except(request.MemberIds).ToList();

                await _projectService.UpdateAsync(id, project);
                return NoContent();
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while removing members", error = ex.Message });
            }
        }

        [HttpGet("status/{status}")]
        public async Task<IActionResult> GetByStatus(string status)
        {
            try
            {
                var projects = await _projectService.GetAllAsync();
                var filteredProjects = projects.Where(p => 
                    p.Status.Equals(status, StringComparison.OrdinalIgnoreCase)).ToList();
                return Ok(filteredProjects);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving projects", error = ex.Message });
            }
        }
    }

    public class CreateProjectRequest
    {
        [Required(ErrorMessage = "Project name is required")]
        [StringLength(100, MinimumLength = 3, ErrorMessage = "Project name must be between 3 and 100 characters")]
        public string Name { get; set; }

        [Required(ErrorMessage = "Description is required")]
        [StringLength(2000, ErrorMessage = "Description cannot exceed 2000 characters")]
        public string Description { get; set; }

        [Required(ErrorMessage = "Creator ID is required")]
        public string CreatedById { get; set; }

        [Required(ErrorMessage = "At least one member is required")]
        public List<string> MemberIds { get; set; } = new List<string>();

        [Required(ErrorMessage = "Start date is required")]
        public DateTime StartDate { get; set; }

        public DateTime? EndDate { get; set; }
    }

    public class UpdateProjectRequest
    {
        [StringLength(100, MinimumLength = 3, ErrorMessage = "Project name must be between 3 and 100 characters")]
        public string Name { get; set; }

        [StringLength(2000, ErrorMessage = "Description cannot exceed 2000 characters")]
        public string Description { get; set; }

        public List<string> MemberIds { get; set; }

        public DateTime? StartDate { get; set; }

        public DateTime? EndDate { get; set; }
    }

    public class AddMembersRequest
    {
        [Required(ErrorMessage = "Member IDs are required")]
        public List<string> MemberIds { get; set; }
    }

    public class RemoveMembersRequest
    {
        [Required(ErrorMessage = "Member IDs are required")]
        public List<string> MemberIds { get; set; }
    }
}
