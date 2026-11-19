namespace DynamicForm.Api.Dtos;

// One entry per dynamic (non-static) field. `Label` is the field's identifier (e.g. "expiryDate"),
// not display text; the React config supplies the human-readable title separately.
public sealed record DynamicFieldDto(string Label, string Type, string? Value, string Format);

// Static fields are top-level properties; everything else comes back inside DynamicFields.
public sealed record FormRecordDto(
    string Name,
    string Category,
    string Priority,
    List<DynamicFieldDto> DynamicFields);
