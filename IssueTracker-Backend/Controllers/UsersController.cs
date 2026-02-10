using Microsoft.AspNetCore.Mvc;
using IssueTracker.Models;
using IssueTracker.Services;
using IssueTracker.Entities;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.Extensions.Logging;
using System.Linq;

namespace IssueTracker.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UsersController : ControllerBase
    {
        private readonly IUserService _userService;
        private readonly ILogger<UsersController> _logger;

        public UsersController(IUserService userService, ILogger<UsersController> logger)
        {
            _userService = userService;
            _logger = logger;
        }

        [HttpGet("me")]
        public async Task<IActionResult> GetCurrentUser()
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userId))
                return Unauthorized(new { message = "User not authenticated" });

            var user = await _userService.GetByIdAsync(userId);
            if (user == null)
                return NotFound(new { message = "User not found" });

            // Don't send sensitive information
            user.PasswordHash = null;
            user.PasswordSalt = null;

            return Ok(user);
        }

        [HttpGet]
        public async Task<IActionResult> GetAll() => Ok(await _userService.GetAllAsync());

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(string id)
        {
            var user = await _userService.GetByIdAsync(id);
            if (user == null)
                return NotFound(new { message = $"User with ID {id} not found" });

            // Don't send sensitive information
            user.PasswordHash = null;
            user.PasswordSalt = null;

            return Ok(user);
        }

        [HttpGet("by-name/{username}")]
        public async Task<IActionResult> GetByUsername(string username)
        {
            var user = await _userService.GetByUsernameAsync(username);
            if (user == null)
                return NotFound(new { message = $"User with username {username} not found" });

            // Don't send sensitive information
            user.PasswordHash = null;
            user.PasswordSalt = null;

            return Ok(user);
        }

        [HttpGet("search")]
        public async Task<IActionResult> SearchUsers([FromQuery] string term)
        {
            if (string.IsNullOrWhiteSpace(term))
                return BadRequest(new { message = "Search term is required" });

            var users = await _userService.GetAllAsync();
            var filteredUsers = users
                .Where(u => u.Username.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                           u.FullName?.Contains(term, StringComparison.OrdinalIgnoreCase) == true)
                .Select(u => new
                {
                    u.Id,
                    u.Username,
                    u.FullName,
                    u.Email,
                    u.Role
                })
                .ToList();

            return Ok(filteredUsers);
        }

        [HttpPost]
        public async Task<IActionResult> Create(User user)
        {
            await _userService.CreateAsync(user);
            return CreatedAtAction(nameof(GetById), new { id = user.Id }, user);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(string id, [FromBody] UserUpdateRequest request)
        {
            try
            {
                _logger.LogInformation("Updating user with ID: {UserId}", id);
                _logger.LogInformation("Update request data: {@RequestData}", request);

                if (!ModelState.IsValid)
                {
                    _logger.LogWarning("Invalid model state: {@ModelState}", ModelState);
                    return BadRequest(ModelState);
                }

                var existingUser = await _userService.GetByIdAsync(id);
                if (existingUser == null)
                {
                    _logger.LogWarning("User not found with ID: {UserId}", id);
                    return NotFound(new { message = $"User with ID {id} not found" });
                }

                _logger.LogInformation("Found existing user: {@User}", existingUser);

                // Update only the fields from the request
                existingUser.Username = request.Username;
                existingUser.Email = request.Email;
                existingUser.FullName = request.FullName;
                existingUser.Role = request.Role;
                existingUser.UpdatedAt = DateTime.UtcNow;

                _logger.LogInformation("Updated user data: {@User}", existingUser);

                var result = await _userService.UpdateAsync(id, existingUser);
                if (!result)
                {
                    _logger.LogWarning("Failed to update user with ID: {UserId}", id);
                    return NotFound(new { message = $"User with ID {id} not found" });
                }

                _logger.LogInformation("Successfully updated user with ID: {UserId}", id);
                return NoContent();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating user with ID: {UserId}", id);
                return StatusCode(500, new { message = "An unexpected error occurred", error = ex.Message });
            }
        }

        [HttpPut("me")]
        public async Task<IActionResult> UpdateCurrentUser([FromBody] UserUpdateRequest request)
        {
            try
            {
                _logger.LogInformation("Updating current user");
                _logger.LogInformation("Update request data: {@RequestData}", request);

                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (string.IsNullOrEmpty(userId))
                {
                    _logger.LogWarning("User not authenticated");
                    return Unauthorized(new { message = "User not authenticated" });
                }

                if (!ModelState.IsValid)
                {
                    _logger.LogWarning("Invalid model state: {@ModelState}", ModelState);
                    return BadRequest(ModelState);
                }

                var user = await _userService.GetByIdAsync(userId);
                if (user == null)
                {
                    _logger.LogWarning("User not found: {UserId}", userId);
                    return NotFound(new { message = "User not found" });
                }

                // Update only the fields that can be changed
                user.Username = request.Username;
                user.Email = request.Email;
                user.FullName = request.FullName;
                user.Role = request.Role;
                user.UpdatedAt = DateTime.UtcNow;

                var success = await _userService.UpdateAsync(userId, user);
                if (!success)
                {
                    _logger.LogWarning("Failed to update user: {UserId}", userId);
                    return NotFound(new { message = "User not found" });
                }

                _logger.LogInformation("Successfully updated user: {UserId}", userId);
                return NoContent();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating current user");
                return StatusCode(500, new { message = "An unexpected error occurred", error = ex.Message });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id)
        {
            var result = await _userService.DeleteAsync(id);
            return result ? NoContent() : NotFound(new { message = $"User with ID {id} not found" });
        }
    }
}