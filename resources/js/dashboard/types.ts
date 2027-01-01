type Trend = { value: number; trend: number | null };
export type DashboardData = {
  site: {
    name: string;
    tagline: string;
    url: string;
    host: string;
    status: string;
    updated_at: string | null;
    active_theme: string;
    homepage_builder_id: string | null;
  };
  stats: {
    users: Trend;
    posts: Trend;
    pages: Trend;
    media: number;
    builder_pages: number;
  };
  systemStatus: {
    website: string;
    website_healthy: boolean;
    runtime: string;
    php_version: string;
    database: string;
    database_healthy: boolean;
    cache: string;
    queue: string;
    active_extensions: number;
  };
  recentActivity: {
    id: string;
    title: string;
    actor: string;
    action: string;
    timestamp: string | null;
    href: string;
    status: string;
  }[];
};
