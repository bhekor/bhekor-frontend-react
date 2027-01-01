export function installRoutes() {
  const paths = {
    dashboard: "dashboard",
    login: "login",
    "password.request": "forgot-password",
    register: "register",
    "content.index": "content",
    "content.create": "content/create",
    "users.index": "users",
    "users.create": "users/create",
    "access.roles.index": "access/roles",
    "marketplace.manage": "marketplace/manage",
    "extensions.install": "extensions/install",
    "media.index": "media",
    "activity.index": "activity",
    "ai-chat.index": "ai-chat",
    "builder.index": "builder",
    "builder.edit": "builder/{id}/edit",
    "notifications.index": "notifications",
    "profile.edit": "settings/profile",
    logout: "logout",
    "infrastructure.runtime": "infrastructure/runtime",
    "infrastructure.health": "infrastructure/health",
  };
  Object.assign(globalThis, {
    Ziggy: {
      url: location.origin,
      defaults: {},
      routes: Object.fromEntries(
        Object.entries(paths).map(([name, path]) => [
          name,
          { uri: "manage/" + path, methods: ["GET"] },
        ]),
      ),
    },
  });
}
