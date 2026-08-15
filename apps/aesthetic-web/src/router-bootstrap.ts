export function createRouterAfterProjectAuth<TRouter>(
  bootstrapAuth: () => void,
  createAppRouter: () => TRouter
) {
  bootstrapAuth();
  return createAppRouter();
}
