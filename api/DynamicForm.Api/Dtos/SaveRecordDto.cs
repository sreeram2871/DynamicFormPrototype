using System.ComponentModel.DataAnnotations;

namespace DynamicForm.Api.Dtos;

// `Value` is the raw string the field was saved with (e.g. "2026-11-20", "20:41:00"); null clears it.
public sealed record SaveDynamicFieldDto(string Label, string? Value);

public sealed record SaveRecordDto(
    [Required] string Name,
    [Required] string Category,
    [Required] string Priority,
    List<SaveDynamicFieldDto>? DynamicFields);
