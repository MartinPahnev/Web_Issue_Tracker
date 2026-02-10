export const ALL_STATUSES = ['Open', 'In Progress', 'Closed', 'Cancelled'];
export const STATUS_DISPLAY_NAMES = {
    'Open': 'Open',
    'In Progress': 'In Progress',
    'Closed': 'Closed',
    'Cancelled': 'Cancelled'
};

export const ALL_PRIORITIES = ['Low', 'Medium', 'High'];
export const PRIORITY_DISPLAY_NAMES = {
    'Low': 'Low',
    'Medium': 'Medium',
    'High': 'High'
};

export const formatDate = (date) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'Invalid Date';
    return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

export const formatDateToInput = (date) => {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
};

export const parseDateFromInput = (dateString) => {
    if (!dateString) return null;
    const d = new Date(dateString);
    return isNaN(d.getTime()) ? null : d;
};

export const StatusBadge = ({ status }) => {
    const displayName = STATUS_DISPLAY_NAMES[status] || status;
    return (
        <div className={`status-badge ${status}`}>
            <span>{displayName}</span>
        </div>
    );
};

export const PriorityIndicator = ({ priority }) => {
    const displayName = PRIORITY_DISPLAY_NAMES[priority] || priority;
    return (
        <div className={`priority-indicator ${priority}`}>
            <div className="priority-dots">
                <span className="priority-dot"></span>
                <span className="priority-dot"></span>
                <span className="priority-dot"></span>
            </div>
            <span className="priority-text">{displayName}</span>
        </div>
    );
};

export const TagsDisplay = ({ tags = [] }) => {
    if (!tags || tags.length === 0) {
        return <span className="text-muted">No tags</span>;
    }
    return (
        <div className="ticket-tags-container">
            {tags.map((tag, index) => (
                <span key={index} className="ticket-tag">{tag}</span>
            ))}
        </div>
    );
};

export const CommentsDisplay = ({ comments = [] }) => {
    if (!comments || comments.length === 0) {
        return <div className="text-muted">No comments yet</div>;
    }

    // Get current user info to display "You" for own comments
    const currentUser = JSON.parse(localStorage.getItem('user'));

    return (
        <div className="comments-list">
            {comments.map((comment, index) => {
                const isOwnComment = currentUser && (comment.author === currentUser.id || comment.Author === currentUser.id);
                const authorDisplay = isOwnComment ? 'You' : (comment.authorName || comment.AuthorName || comment.author || comment.Author || 'Unknown User');

                return (
                    <div key={comment.id || comment.Id || index} className="comment-item">
                        <div className="comment-author">{authorDisplay}</div>
                        <div className="comment-text">{comment.text || comment.Text}</div>
                        <div className="comment-date">{formatDate(comment.createdAt || comment.CreatedAt)}</div>
                    </div>
                );
            })}
        </div>
    );
};

export const AttachmentsDisplay = ({ attachments = [] }) => {
    if (!attachments || attachments.length === 0) {
        return <div className="text-muted">No attachments</div>;
    }
    return (
        <div className="attachments-list">
            {attachments.map((attachment, index) => (
                <div key={index} className="attachment-item">
                    {attachment}
                </div>
            ))}
        </div>
    );
};
