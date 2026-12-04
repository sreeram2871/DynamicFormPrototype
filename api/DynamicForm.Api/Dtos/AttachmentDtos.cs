namespace DynamicForm.Api.Dtos;
public sealed record FormAttachmentDto(int Id, string FileName, long FileSizeBytes, string ContentType);
public sealed record AttachmentReplacement(int AttachmentId, string ClientId);
public sealed record AttachmentChanges(string[] Add, AttachmentReplacement[] Replace, int[] Remove);
