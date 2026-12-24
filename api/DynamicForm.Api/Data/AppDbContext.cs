using DynamicForm.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<FormAttachment> FormAttachments => Set<FormAttachment>();
    public DbSet<FormRecord> FormRecords => Set<FormRecord>();
    public DbSet<ProjectRecordData> ProjectRecordData => Set<ProjectRecordData>();
    public DbSet<FormSaveSubmission> FormSaveSubmissions => Set<FormSaveSubmission>();
    public DbSet<DynamicFieldDefinition> DynamicFieldDefinitions => Set<DynamicFieldDefinition>();
    public DbSet<DynamicFieldValue> DynamicFieldValues => Set<DynamicFieldValue>();
    public DbSet<DynamicFieldDependency> DynamicFieldDependencies => Set<DynamicFieldDependency>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<CategoryDependentOption> CategoryDependentOptions => Set<CategoryDependentOption>();
    public DbSet<FormComponentValue> FormComponentValues => Set<FormComponentValue>();

    /// <summary>
    /// Configures the relational model for tenant-owned records, category selections,
    /// conditional fields and reusable component instances. Uses a composite principal
    /// key for component ownership, a unique instance index to prevent duplicate
    /// saves and a JSON check constraint to guard serialized data. Adds optional grid
    /// ownership and an ordered lookup index while retaining standalone component relationships.
    /// </summary>
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var category = modelBuilder.Entity<Category>();
        category.Property(c => c.Name).HasMaxLength(200).IsRequired();
        category.Property(c => c.IsActive).HasDefaultValue(true);
        category.HasIndex(c => new { c.TenantId, c.Name }).IsUnique();
        category.HasAlternateKey(c => new { c.TenantId, c.Id })
            .HasName("AK_Categories_TenantId_Id");

        var dependentOption = modelBuilder.Entity<CategoryDependentOption>();
        dependentOption.Property(o => o.OptionValue).HasMaxLength(100).IsRequired();
        dependentOption.Property(o => o.OptionLabel).HasMaxLength(200).IsRequired();
        dependentOption.Property(o => o.IsActive).HasDefaultValue(true);
        dependentOption.HasAlternateKey(o => new { o.TenantId, o.ParentCategoryId, o.Id })
            .HasName("AK_CategoryDependentOptions_Tenant_Parent_Id");
        dependentOption.HasIndex(o => new
        {
            o.TenantId, o.ParentCategoryId, o.OptionValue
        }).IsUnique();
        dependentOption.HasIndex(o => new
        {
            o.TenantId, o.ParentCategoryId, o.IsActive, o.DisplayOrder
        });
        dependentOption.HasOne<Category>()
            .WithMany(c => c.DependentOptions)
            .HasForeignKey(o => new { o.TenantId, o.ParentCategoryId })
            .HasPrincipalKey(c => new { c.TenantId, c.Id })
            .OnDelete(DeleteBehavior.Restrict);

        var formRecord = modelBuilder.Entity<FormRecord>();
        formRecord.Property(r => r.Id).ValueGeneratedNever();
        formRecord.Property(r => r.StudentStatus)
            .HasMaxLength(20)
            .HasDefaultValue("Yes")
            .IsRequired();
        formRecord.HasIndex(r => r.TenantId).IsUnique();
        formRecord.HasOne<Category>()
            .WithMany()
            .HasForeignKey(r => new { r.TenantId, r.CategoryId })
            .HasPrincipalKey(c => new { c.TenantId, c.Id })
            .OnDelete(DeleteBehavior.Restrict);
        formRecord.HasOne<CategoryDependentOption>()
            .WithMany()
            .HasForeignKey(r => new { r.TenantId, r.CategoryId, r.CategoryDependentOptionId })
            .HasPrincipalKey(o => new { o.TenantId, o.ParentCategoryId, o.Id })
            .OnDelete(DeleteBehavior.Restrict);

        formRecord.HasAlternateKey(r => new { r.TenantId, r.Id })
            .HasName("AK_FormRecords_TenantId_Id");

        var receipt = modelBuilder.Entity<FormSaveSubmission>();
        receipt.ToTable("FormSaveSubmissions");
        receipt.HasKey(r => new { r.TenantId, r.SubmissionId });
        receipt.Property(r => r.RequestHash).HasMaxLength(64).IsRequired();
        receipt.Property(r => r.ResponseJson).IsRequired();

        var projectData = modelBuilder.Entity<ProjectRecordData>();
        projectData.ToTable("ProjectRecordData", table =>
            table.HasCheckConstraint("CK_ProjectRecordData_ValuesJson", "ISJSON([ValuesJson]) = 1"));
        projectData.Property(p => p.ProjectCode).HasMaxLength(64).IsRequired();
        projectData.Property(p => p.ValuesJson).IsRequired();
        projectData.HasIndex(p => new { p.TenantId, p.FormRecordId, p.ProjectCode }).IsUnique();
        projectData.HasOne<FormRecord>().WithMany()
            .HasForeignKey(p => new { p.TenantId, p.FormRecordId })
            .HasPrincipalKey(r => new { r.TenantId, r.Id })
            .OnDelete(DeleteBehavior.Cascade);

        var attachment = modelBuilder.Entity<FormAttachment>();
        attachment.HasOne<FormRecord>().WithMany(r => r.Attachments)
            .HasForeignKey(a => new { a.TenantId, a.FormRecordId })
            .HasPrincipalKey(r => new { r.TenantId, r.Id }).OnDelete(DeleteBehavior.Cascade);

        var component = modelBuilder.Entity<FormComponentValue>();
        component.Property(v => v.ComponentKey).HasMaxLength(100).IsRequired();
        component.Property(v => v.InstanceKey).HasMaxLength(100).IsRequired();
        component.Property(v => v.GridKey).HasMaxLength(100);
        component.Property(v => v.ValuesJson).IsRequired();
        component.HasIndex(v => new { v.TenantId, v.FormRecordId, v.GridKey, v.DisplayOrder });
        component.HasIndex(v => new { v.TenantId, v.FormRecordId, v.InstanceKey }).IsUnique();
        component.HasOne<FormRecord>()
            .WithMany(r => r.ComponentValues)
            .HasForeignKey(v => new { v.TenantId, v.FormRecordId })
            .HasPrincipalKey(r => new { r.TenantId, r.Id })
            .OnDelete(DeleteBehavior.Cascade);
        component.ToTable("FormComponentValues", table =>
            table.HasCheckConstraint("CK_FormComponentValues_ValuesJson", "ISJSON([ValuesJson]) = 1"));

        var definition = modelBuilder.Entity<DynamicFieldDefinition>();
        definition.HasIndex(d => new { d.TenantId, d.Label }).IsUnique();
        definition.HasAlternateKey(d => new { d.TenantId, d.Id })
            .HasName("AK_DynamicFieldDefinitions_TenantId_Id");

        modelBuilder.Entity<DynamicFieldValue>()
            .HasIndex(v => new { v.FormRecordId, v.DynamicFieldDefinitionId })
            .IsUnique();
        modelBuilder.Entity<DynamicFieldValue>()
            .HasOne<FormRecord>()
            .WithMany(r => r.DynamicFieldValues)
            .HasForeignKey(v => v.FormRecordId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<DynamicFieldValue>()
            .HasOne<DynamicFieldDefinition>()
            .WithMany()
            .HasForeignKey(v => v.DynamicFieldDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        var dependency = modelBuilder.Entity<DynamicFieldDependency>();
        dependency.Property(d => d.ParentFieldKey).HasMaxLength(100).IsRequired();
        dependency.Property(d => d.TriggerValue).HasMaxLength(200).IsRequired();
        dependency.Property(d => d.DisplayOrder).HasDefaultValue(1);
        dependency.Property(d => d.IsActive).HasDefaultValue(true);
        dependency.HasIndex(d => new
        {
            d.TenantId,
            d.ParentFieldKey,
            d.TriggerValue,
            d.DynamicFieldDefinitionId
        }).IsUnique();
        dependency.HasIndex(d => new
        {
            d.TenantId,
            d.ParentFieldKey,
            d.TriggerValue,
            d.IsActive
        });
        dependency.HasOne<DynamicFieldDefinition>()
            .WithMany()
            .HasForeignKey(d => new { d.TenantId, d.DynamicFieldDefinitionId })
            .HasPrincipalKey(d => new { d.TenantId, d.Id })
            .OnDelete(DeleteBehavior.Restrict);
    }
}
