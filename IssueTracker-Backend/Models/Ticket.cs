using MongoDB.Bson.Serialization.Attributes;
using MongoDB.Bson;
using System.Collections.Generic;
using IssueTracker.Models;
using System.ComponentModel.DataAnnotations;

public class Ticket
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = null!;

    [Required(ErrorMessage = "Title is required")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Title must be between 3 and 100 characters")]
    [BsonElement("Title")]
    public string Title { get; set; } = null!;

    [Required(ErrorMessage = "Description is required")]
    [StringLength(2000, ErrorMessage = "Description cannot exceed 2000 characters")]
    [BsonElement("Description")]
    public string Description { get; set; } = null!;

    [Required(ErrorMessage = "Status is required")]
    [RegularExpression("^(Open|In Progress|Closed|Cancelled)$", ErrorMessage = "Invalid status value")]
    [BsonElement("Status")]
    public string Status { get; set; } = "Open"; // Default status is Open

    [Required(ErrorMessage = "Priority is required")]
    [RegularExpression("^(Low|Medium|High)$", ErrorMessage = "Invalid priority value")]
    [BsonElement("Priority")]
    public string Priority { get; set; } = "Medium"; // Default priority is Medium

    [Required(ErrorMessage = "Assignee is required")]
    [BsonRepresentation(BsonType.ObjectId)]
    [BsonElement("Assignee")]
    public string Assignee { get; set; } = null!;

    [Required(ErrorMessage = "Project ID is required")]
    [BsonRepresentation(BsonType.ObjectId)]
    [BsonElement("ProjectId")]
    public string ProjectId { get; set; } = null!;

    [Required(ErrorMessage = "Created By is required")]
    [BsonRepresentation(BsonType.ObjectId)]
    [BsonElement("CreatedBy")]
    public string CreatedBy { get; set; } = null!;

    [BsonRepresentation(BsonType.ObjectId)]
    [BsonElement("UpdatedBy")]
    public string? UpdatedBy { get; set; }

    [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
    [BsonElement("CreatedAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
    [BsonElement("UpdatedAt")]
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [BsonElement("DueDate")]
    public DateTime? DueDate { get; set; }

    [BsonElement("Comments")]
    public List<TicketComment> Comments { get; set; } = new List<TicketComment>();

    // Embedded metadata
    [ValidateTicketMeta]
    [BsonElement("Meta")]
    public TicketMeta Meta { get; set; } = new TicketMeta();

    public void UpdateTimestamp()
    {
        UpdatedAt = DateTime.UtcNow;
    }

    public void AddComment(TicketComment comment)
    {
        if (comment == null)
            throw new ArgumentNullException(nameof(comment));

        Comments.Add(comment);
        UpdateTimestamp();
    }

    public void UpdateMeta(TicketMeta meta)
    {
        if (meta == null)
            throw new ArgumentNullException(nameof(meta));

        Meta = meta;
        UpdateTimestamp();
    }

    public void AddTag(string tag)
    {
        if (string.IsNullOrWhiteSpace(tag))
            throw new ArgumentException("Tag cannot be empty", nameof(tag));

        Meta.Tags ??= new List<string>();

        if (!Meta.Tags.Contains(tag))
        {
            Meta.Tags.Add(tag);
            UpdateTimestamp();
        }
    }

    public void RemoveTag(string tag)
    {
        if (Meta.Tags?.Remove(tag) == true)
        {
            UpdateTimestamp();
        }
    }

    public void AddAttachment(string attachmentPath)
    {
        if (string.IsNullOrWhiteSpace(attachmentPath))
            throw new ArgumentException("Attachment path cannot be empty", nameof(attachmentPath));

        Meta.Attachments ??= new List<string>();

        if (!Meta.Attachments.Contains(attachmentPath))
        {
            Meta.Attachments.Add(attachmentPath);
            UpdateTimestamp();
        }
    }

    public void RemoveAttachment(string attachmentPath)
    {
        if (Meta.Attachments?.Remove(attachmentPath) == true)
        {
            UpdateTimestamp();
        }
    }
}
