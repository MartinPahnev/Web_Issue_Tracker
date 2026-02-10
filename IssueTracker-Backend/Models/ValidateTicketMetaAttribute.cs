using System.ComponentModel.DataAnnotations;

namespace IssueTracker.Models
{
    public class ValidateTicketMetaAttribute : ValidationAttribute
    {
        private const int MaxTags = 10;
        private const int MaxAttachments = 5;
        private const int MaxTagLength = 50;

        protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
        {
            if (value == null)
                return ValidationResult.Success;

            if (value is not TicketMeta meta)
                return new ValidationResult("Invalid type for TicketMeta validation");

            // Validate tags
            if (meta.Tags != null)
            {
                if (meta.Tags.Count > MaxTags)
                    return new ValidationResult($"Maximum number of tags ({MaxTags}) exceeded");

                foreach (var tag in meta.Tags)
                {
                    if (string.IsNullOrWhiteSpace(tag))
                        return new ValidationResult("Tags cannot be empty");

                    if (tag.Length > MaxTagLength)
                        return new ValidationResult($"Tag length cannot exceed {MaxTagLength} characters");
                }
            }

            // Validate attachments
            if (meta.Attachments != null)
            {
                if (meta.Attachments.Count > MaxAttachments)
                    return new ValidationResult($"Maximum number of attachments ({MaxAttachments}) exceeded");

                foreach (var attachment in meta.Attachments)
                {
                    if (string.IsNullOrWhiteSpace(attachment))
                        return new ValidationResult("Attachment paths cannot be empty");
                }
            }

            return ValidationResult.Success;
        }
    }
} 