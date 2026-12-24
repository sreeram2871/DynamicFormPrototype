namespace DynamicForm.Api.Models;

/// <summary>Committed unified save receipt scoped to tenant and submission identifier.</summary>
public sealed class FormSaveSubmission
{
    public int TenantId { get; set; }
    public Guid SubmissionId { get; set; }
    public string RequestHash { get; set; } = string.Empty;
    public string ResponseJson { get; set; } = string.Empty;
}
