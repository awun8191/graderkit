const projectRoute =
  /^\/projects\/(\d+)(?:\/(?:data(?:\/import)?|evaluators(?:\/\d+)?|runs(?:\/\d+)?))?\/?$/;

export function projectIdFromRoute(pathname: string): number | null {
  const match = projectRoute.exec(pathname);
  return match ? Number(match[1]) : null;
}

export function isProvidersRoute(pathname: string): boolean {
  return pathname === "/settings/providers" || pathname === "/settings/providers/";
}

export function isProjectsRoute(pathname: string): boolean {
  return pathname === "/projects" || pathname === "/projects/";
}
