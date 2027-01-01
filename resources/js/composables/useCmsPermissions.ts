import type { SharedData } from "@/types";
import type { CmsPermission } from "@/types/content";
import { pageData } from "@/model";

import { derived } from "@/model";

/**
 * Read temporary CMS permissions shared via Inertia.
 * Backend policies remain the authority; this only drives UI affordances.
 */
export function useCmsPermissions() {
  const page = pageData<SharedData>();

  const permissions = derived(() => {
    const fromAuth = page.props.auth?.permissions;

    return Array.isArray(fromAuth) ? fromAuth : [];
  });

  const can = (permission: CmsPermission | string) => permissions.value.includes(permission);

  return {
    permissions,
    can,
    canViewContent: derived(() => can("content.view")),
    canCreateContent: derived(() => can("content.create")),
    canUpdateContent: derived(() => can("content.update")),
    canDeleteContent: derived(() => can("content.delete")),
    canSubmitContentForReview: derived(() => can("content.submit_for_review")),
    canReviewContent: derived(() => can("content.review")),
    canPublishContent: derived(() => can("content.publish")),
    canScheduleContent: derived(() => can("content.schedule")),
    canUnpublishContent: derived(() => can("content.unpublish")),
    canArchiveContent: derived(() => can("content.archive")),
    canRestoreContent: derived(() => can("content.restore")),
    canManageContentFields: derived(() => can("content.manage_fields")),
    canManageContentTypes: derived(() => can("content.manage_types")),
    canViewMedia: derived(() => can("media.view")),
    canUploadMedia: derived(() => can("media.upload")),
    canUpdateMedia: derived(() => can("media.update")),
    canDeleteMedia: derived(() => can("media.delete")),
    canRestoreMedia: derived(() => can("media.restore")),
    canViewTaxonomy: derived(() => can("taxonomy.view")),
    canCreateTaxonomy: derived(() => can("taxonomy.create")),
    canUpdateTaxonomy: derived(() => can("taxonomy.update")),
    canDeleteTaxonomy: derived(() => can("taxonomy.delete")),
    canViewTerm: derived(() => can("term.view")),
    canCreateTerm: derived(() => can("term.create")),
    canUpdateTerm: derived(() => can("term.update")),
    canDeleteTerm: derived(() => can("term.delete")),
    canViewRoles: derived(() => can("identity.view_roles")),
    canCreateRoles: derived(() => can("identity.create_roles")),
    canUpdateRoles: derived(() => can("identity.update_roles")),
    canDeleteRoles: derived(() => can("identity.delete_roles")),
    canManageRolePermissions: derived(() => can("identity.manage_role_permissions")),
    canViewUsers: derived(() => can("identity.view_users")),
    canCreateUsers: derived(() => can("identity.create_users")),
    canUpdateUsers: derived(() => can("identity.update_users")),
    canActivateUsers: derived(() => can("identity.activate_users")),
    canDeactivateUsers: derived(() => can("identity.deactivate_users")),
    canManageUserRoles: derived(() => can("identity.manage_user_roles")),
    canManageUserPermissions: derived(() => can("identity.manage_user_permissions")),
    canViewAccessNav: derived(
      () => can("identity.view_roles") || can("identity.view_users") || can("identity.manage_user_roles"),
    ),
    canViewUsersNav: derived(
      () =>
        can("identity.view_users") ||
        can("identity.create_users") ||
        can("identity.update_users") ||
        can("identity.manage_user_roles"),
    ),
    canViewNavigation: derived(() => can("navigation.view")),
    canCreateNavigation: derived(() => can("navigation.create")),
    canUpdateNavigation: derived(() => can("navigation.update")),
    canDeleteNavigation: derived(() => can("navigation.delete")),
    canManageNavigationItems: derived(() => can("navigation.manage_items")),
    canViewSettings: derived(() => can("settings.view")),
    canUpdateSettings: derived(() => can("settings.update")),
    canManageSettings: derived(() => can("settings.manage")),
    canResetSite: derived(() => can("settings.site_reset")),
    canViewBuilder: derived(() => can("builder.view")),
    canCreateBuilder: derived(() => can("builder.create")),
    canUpdateBuilder: derived(() => can("builder.update")),
    canDeleteBuilder: derived(() => can("builder.delete")),
    canPublishBuilder: derived(() => can("builder.publish")),
    canRestoreBuilderRevisions: derived(() => can("builder.restore_revisions")),
    canViewTemplates: derived(() => can("builder.view_templates")),
    canCreateTemplates: derived(() => can("builder.create_templates")),
    canUpdateTemplates: derived(() => can("builder.update_templates")),
    canDeleteTemplates: derived(() => can("builder.delete_templates")),
    canManageTemplateAssignments: derived(() => can("builder.manage_template_assignments")),
    canViewDesignSystem: derived(() => can("builder.view_design_system")),
    canUpdateDesignSystem: derived(() => can("builder.update_design_system")),
    canViewComponents: derived(() => can("builder.view_components")),
    canCreateComponents: derived(() => can("builder.create_components")),
    canUpdateComponents: derived(() => can("builder.update_components")),
    canDeleteComponents: derived(() => can("builder.delete_components")),
    canPublishComponents: derived(() => can("builder.publish_components")),
    canViewWidgetPackages: derived(() => can("builder.view_widget_packages")),
    canInstallWidgetPackages: derived(() => can("builder.install_widget_packages")),
    canActivateWidgetPackages: derived(() => can("builder.activate_widget_packages")),
    canDeactivateWidgetPackages: derived(() => can("builder.deactivate_widget_packages")),
    canUpdateWidgetPackages: derived(() => can("builder.update_widget_packages")),
    canDeleteWidgetPackages: derived(() => can("builder.delete_widget_packages")),
    canViewThemes: derived(() => can("themes.view")),
    canInstallThemes: derived(() => can("themes.install")),
    canActivateThemes: derived(() => can("themes.activate")),
    canUpdateThemes: derived(() => can("themes.update")),
    canDeleteThemes: derived(() => can("themes.delete")),
    canDevelopThemes: derived(() => can("themes.develop")),
    canCreateChildThemes: derived(() => can("themes.create_child")),
    canManageThemeOverrides: derived(() => can("themes.manage_overrides") || can("themes.update")),
    canManageThemeAreas: derived(() => can("themes.manage_areas")),
    canManageThemeParts: derived(() => can("themes.manage_parts") || can("themes.manage_areas")),
    canManageThemeSettings: derived(() => can("themes.manage_settings")),
    canManageThemeLocations: derived(() => can("themes.manage_locations")),
    canExportThemes: derived(() => can("themes.export") || can("themes.view")),
    canViewStarterSites: derived(() => can("starter_sites.view")),
    canImportStarterSites: derived(() => can("starter_sites.import")),
    canRollbackStarterSites: derived(() => can("starter_sites.rollback")),
    canViewExtensions: derived(() => can("extensions.view")),
    canInstallExtensions: derived(() => can("extensions.install")),
    canActivateExtensions: derived(() => can("extensions.activate")),
    canDeactivateExtensions: derived(() => can("extensions.deactivate")),
    canUpdateExtensions: derived(() => can("extensions.update")),
    canDeleteExtensions: derived(() => can("extensions.delete")),
    canApproveExtensionPermissions: derived(() => can("extensions.approve_permissions")),
    canViewMarketplace: derived(() => can("marketplace.view")),
    canManageMarketplace: derived(() => can("marketplace.manage")),
    canPublishMarketplace: derived(() => can("marketplace.publish")),
    canUploadMarketplace: derived(() => can("marketplace.upload")),
    canManageMarketplaceVersions: derived(() => can("marketplace.manage_versions")),
    canInstallMarketplace: derived(() => can("marketplace.install")),
  };
}
