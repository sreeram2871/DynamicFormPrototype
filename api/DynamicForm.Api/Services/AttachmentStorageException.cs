namespace DynamicForm.Api.Services;

public sealed class AttachmentStorageException(Exception inner)
    : Exception("Attachment storage failed.", inner)
{
}
